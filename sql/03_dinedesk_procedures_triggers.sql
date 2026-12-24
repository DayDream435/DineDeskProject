-- 03_dinedesk_procedures_triggers.sql
-- DineDesk: stored procedures and triggers. Run after 02, as root.
-- Every one of these is called by the app during the demo.

USE dinedesk;

DROP TRIGGER IF EXISTS trg_order_items_before_insert;
DROP TRIGGER IF EXISTS trg_orders_after_insert;
DROP TRIGGER IF EXISTS trg_orders_after_delete;
DROP TRIGGER IF EXISTS trg_menu_price_audit;
DROP PROCEDURE IF EXISTS sp_checkout;
DROP PROCEDURE IF EXISTS sp_sales_summary;

DELIMITER $$

-- Trigger 1: when a line is added to an order, copy the current menu price into unit_price
-- (price snapshot), and refuse items that are unavailable or orders that are already paid.
CREATE TRIGGER trg_order_items_before_insert
BEFORE INSERT ON order_items
FOR EACH ROW
BEGIN
  DECLARE v_price DECIMAL(8,2);
  DECLARE v_available BOOLEAN;
  DECLARE v_order_status VARCHAR(10);

  SELECT status INTO v_order_status FROM orders WHERE id = NEW.order_id;
  IF v_order_status <> 'open' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This order is already paid';
  END IF;

  SELECT base_price, is_available INTO v_price, v_available
  FROM menu_items WHERE id = NEW.menu_item_id;
  IF v_available IS NULL OR v_available = FALSE THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This menu item is not available';
  END IF;

  SET NEW.unit_price = v_price;
END$$

-- Trigger 2: a new dine-in order marks its table as occupied.
CREATE TRIGGER trg_orders_after_insert
AFTER INSERT ON orders
FOR EACH ROW
BEGIN
  IF NEW.order_type = 'dine_in' AND NEW.table_id IS NOT NULL THEN
    UPDATE dining_tables SET status = 'occupied' WHERE id = NEW.table_id;
  END IF;
END$$

-- Trigger 3: cancelling (deleting) an open dine-in order frees its table again.
CREATE TRIGGER trg_orders_after_delete
AFTER DELETE ON orders
FOR EACH ROW
BEGIN
  IF OLD.order_type = 'dine_in' AND OLD.table_id IS NOT NULL THEN
    UPDATE dining_tables SET status = 'available' WHERE id = OLD.table_id;
  END IF;
END$$

-- Trigger 4: audit log - every change of a menu price is written to menu_price_audit.
CREATE TRIGGER trg_menu_price_audit
AFTER UPDATE ON menu_items
FOR EACH ROW
BEGIN
  IF NEW.base_price <> OLD.base_price THEN
    INSERT INTO menu_price_audit (menu_item_id, old_price, new_price)
    VALUES (NEW.id, OLD.base_price, NEW.base_price);
  END IF;
END$$

-- Procedure 1: settle an order in one transaction.
--   subtotal = SUM(quantity * unit_price), total = subtotal + tip - discount,
--   cash: change = cash_tendered - total. Then the order is marked paid and its table freed.
-- Errors use SQLSTATE 45000 with a message that is safe to show the cashier.
CREATE PROCEDURE sp_checkout(
  IN p_order_id INT,
  IN p_tip      DECIMAL(8,2),
  IN p_discount DECIMAL(8,2),
  IN p_method   VARCHAR(10),
  IN p_cash     DECIMAL(8,2)
)
BEGIN
  DECLARE v_status   VARCHAR(10);
  DECLARE v_type     VARCHAR(10);
  DECLARE v_table_id INT;
  DECLARE v_subtotal DECIMAL(8,2);
  DECLARE v_total    DECIMAL(8,2);
  DECLARE v_change   DECIMAL(8,2) DEFAULT NULL;
  DECLARE v_not_served INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT status, order_type, table_id INTO v_status, v_type, v_table_id
  FROM orders WHERE id = p_order_id FOR UPDATE;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Order not found';
  END IF;
  IF v_status <> 'open' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This order is already paid';
  END IF;

  SELECT COALESCE(SUM(quantity * unit_price), 0) INTO v_subtotal
  FROM order_items WHERE order_id = p_order_id;

  IF v_subtotal = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'The order has no items';
  END IF;

  -- The guests pay only after ALL their food is served (kitchen status 'served' on every line).
  SELECT COUNT(*) INTO v_not_served FROM order_items WHERE order_id = p_order_id AND status <> 'served';
  IF v_not_served > 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Every item must be served before payment';
  END IF;
  IF p_tip < 0 OR p_discount < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Tip and discount cannot be negative';
  END IF;

  SET v_total = v_subtotal + p_tip - p_discount;
  IF v_total < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Discount is larger than the bill';
  END IF;

  IF p_method = 'cash' THEN
    IF p_cash IS NULL OR p_cash < v_total THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cash tendered is less than the total';
    END IF;
    SET v_change = p_cash - v_total;
  ELSEIF p_method = 'qr' THEN
    SET p_cash = NULL;
  ELSE
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Payment method must be cash or qr';
  END IF;

  INSERT INTO payments (order_id, subtotal, tip_amount, discount_amount, total, method, cash_tendered, change_due)
  VALUES (p_order_id, v_subtotal, p_tip, p_discount, v_total, p_method, p_cash, v_change);

  UPDATE orders SET status = 'paid', closed_at = NOW() WHERE id = p_order_id;

  IF v_type = 'dine_in' AND v_table_id IS NOT NULL THEN
    UPDATE dining_tables SET status = 'available' WHERE id = v_table_id;
  END IF;

  COMMIT;

  SELECT * FROM payments WHERE order_id = p_order_id;
END$$

-- Procedure 2: sales summary for one day (admin dashboard).
CREATE PROCEDURE sp_sales_summary(IN p_day DATE)
BEGIN
  SELECT COUNT(*)                        AS orders_paid,
         COALESCE(SUM(total), 0)         AS revenue,
         COALESCE(SUM(tip_amount), 0)    AS tips,
         COALESCE(SUM(discount_amount),0) AS discounts,
         COALESCE(SUM(method = 'cash'), 0) AS cash_count,
         COALESCE(SUM(method = 'qr'), 0)   AS qr_count
  FROM payments
  WHERE DATE(created_at) = p_day;

  SELECT m.name, SUM(oi.quantity) AS qty, SUM(oi.quantity * oi.unit_price) AS sales
  FROM payments p
  JOIN order_items oi ON oi.order_id = p.order_id
  JOIN menu_items m   ON m.id = oi.menu_item_id
  WHERE DATE(p.created_at) = p_day
  GROUP BY m.id, m.name
  ORDER BY qty DESC
  LIMIT 5;
END$$

DELIMITER ;
