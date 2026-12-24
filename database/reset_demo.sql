-- reset_demo.sql - ONE file that rebuilds the whole DineDesk database for the demo.
-- Run it in Workbench (File > Open SQL Script > lightning bolt) as root, or:  mysql -u root -p < database/reset_demo.sql
-- It does: schema (8 tables) -> sample data (3 accounts, 8 tables, 10 menu items) -> 4 triggers + 2 stored procedures -> dinedesk_app account.
-- After running it: refresh the schema panel, restart nothing, but LOG OUT and log in again in every browser window.
-- Built from sql/01 to sql/04 (keep them in sync: if you change the schema, rebuild this file).


-- ============ sql/01_dinedesk_schema.sql ============
-- 01_dinedesk_schema.sql
-- DineDesk: the schema (8 tables). Run this file first, as root.
--

CREATE DATABASE IF NOT EXISTS dinedesk;
USE dinedesk;

DROP TABLE IF EXISTS menu_price_audit;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS menu_items;
DROP TABLE IF EXISTS dining_tables;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS restaurant_profile;

-- One row: the restaurant's own name, address and logo (white-label app).
CREATE TABLE restaurant_profile (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  name     VARCHAR(100) NOT NULL,
  address  VARCHAR(255) NULL,
  logo_url VARCHAR(255) NULL
);

-- App users who log in (not MySQL accounts). role is what the app checks.
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,              -- bcrypt, 60 chars; 255 leaves room
  full_name     VARCHAR(100) NOT NULL,
  role          ENUM('admin','cashier','kitchen') NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE dining_tables (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  table_number  VARCHAR(10) NOT NULL UNIQUE,
  seat_capacity TINYINT UNSIGNED NOT NULL,
  section       ENUM('indoor','outdoor','bar') NOT NULL DEFAULT 'indoor',
  status        ENUM('available','occupied','needs_bill','reserved') NOT NULL DEFAULT 'available'
);

CREATE TABLE menu_items (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL,
  category     VARCHAR(50) NOT NULL,
  description  VARCHAR(255) NULL,
  base_price   DECIMAL(8,2) NOT NULL CHECK (base_price >= 0),
  photo_url    VARCHAR(255) NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE
);

-- Dine-in orders have table_id; pickup orders have customer_name + customer_phone instead.
CREATE TABLE orders (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  order_type     ENUM('dine_in','pickup') NOT NULL,
  table_id       INT NULL,
  customer_name  VARCHAR(100) NULL,
  customer_phone VARCHAR(20) NULL,
  created_by     INT NULL,
  status         ENUM('open','paid') NOT NULL DEFAULT 'open',
  opened_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at      DATETIME NULL,
  FOREIGN KEY (table_id)   REFERENCES dining_tables(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id)         ON DELETE SET NULL
);

-- Junction between orders and menu_items (M:N), with its own attributes.
CREATE TABLE order_items (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  order_id             INT NOT NULL,
  menu_item_id         INT NOT NULL,
  quantity             TINYINT UNSIGNED NOT NULL DEFAULT 1,
  unit_price           DECIMAL(8,2) NOT NULL DEFAULT 0.00,  -- price snapshot, set by trg_order_items_before_insert
  status               ENUM('new','preparing','ready','served') NOT NULL DEFAULT 'new',
  special_instructions VARCHAR(255) NULL,
  FOREIGN KEY (order_id)     REFERENCES orders(id)     ON DELETE CASCADE,
  FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE RESTRICT
);

-- 1:1 with orders (UNIQUE order_id). Written only by sp_checkout.
CREATE TABLE payments (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  order_id        INT NOT NULL UNIQUE,
  subtotal        DECIMAL(8,2) NOT NULL,
  tip_amount      DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  total           DECIMAL(8,2) NOT NULL,
  method          ENUM('cash','qr') NOT NULL,
  cash_tendered   DECIMAL(8,2) NULL,
  change_due      DECIMAL(8,2) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT
);

-- Every menu price change, written by the trg_menu_price_audit trigger.
CREATE TABLE menu_price_audit (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  menu_item_id INT NOT NULL,
  old_price    DECIMAL(8,2) NOT NULL,
  new_price    DECIMAL(8,2) NOT NULL,
  changed_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
);

-- ============ sql/02_dinedesk_sample_data.sql ============
-- 02_dinedesk_sample_data.sql
-- DineDesk: sample data (demo restaurant, test accounts, menu). Run after 01_dinedesk_schema.sql, as root.
-- Test accounts (password = role + 1234): admin / admin1234, cashier / cashier1234, kitchen / kitchen1234
-- The hashes were made with: node -e "require('bcryptjs').hash('admin1234', 10).then(console.log)"

USE dinedesk;

INSERT INTO restaurant_profile (name, address, logo_url) VALUES
('DineDesk Bistro', '99 Moo 18, Khlong Nueng, Khlong Luang, Pathum Thani 12120', NULL);

INSERT INTO users (username, password_hash, full_name, role) VALUES
('admin',   '$2a$10$NdOqhYNF766YC7.rzlEtf.8Xlt6OIXblyNBwv8gywo6OUE7GrCsji', 'Somchai Admin',   'admin'),
('cashier', '$2a$10$nfx2gFnLDJ81Zs3IA86N2Omy7k7nHs.txcitIPK9P7kMDEHYPV/36', 'Nida Cashier',    'cashier'),
('kitchen', '$2a$10$3zELTGhOdEK2NTB4ZnVG8OD63Hp71n9RH8X7V7n/uE.u6zqL8rZWq', 'Arthit Kitchen',  'kitchen');

INSERT INTO dining_tables (table_number, seat_capacity, section) VALUES
('T1', 2, 'indoor'), ('T2', 4, 'indoor'), ('T3', 4, 'indoor'), ('T4', 6, 'indoor'),
('O1', 4, 'outdoor'), ('O2', 4, 'outdoor'), ('B1', 1, 'bar'), ('B2', 1, 'bar');

INSERT INTO menu_items (name, category, description, base_price, is_available) VALUES
('Pad Thai',               'Main',    'Rice noodles, shrimp, tamarind sauce',      95.00, TRUE),
('Green Curry Chicken',    'Main',    'With jasmine rice',                         120.00, TRUE),
('Basil Pork with Egg',    'Main',    'Pad kra pao, fried egg on top',              85.00, TRUE),
('Tom Yum Goong',          'Soup',    'Spicy and sour prawn soup',                 150.00, TRUE),
('Som Tum',                'Salad',   'Green papaya salad',                         70.00, TRUE),
('Spring Rolls',           'Starter', 'Four pieces, sweet chili dip',               60.00, TRUE),
('Mango Sticky Rice',      'Dessert', 'Seasonal mango',                             90.00, FALSE),
('Thai Iced Tea',          'Drink',   NULL,                                         45.00, TRUE),
('Fresh Coconut',          'Drink',   NULL,                                         55.00, TRUE),
('Water',                  'Drink',   '500 ml bottle',                              15.00, TRUE);

-- ============ sql/03_dinedesk_procedures_triggers.sql ============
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

-- ============ sql/04_dinedesk_app_user.sql ============
-- 04_dinedesk_app_user.sql
-- DineDesk: the least-privilege MySQL account the app connects as. Run as root.
-- The app never connects as root. Replace the password below with your own and put the same value in .env (DB_PASS).

CREATE USER IF NOT EXISTS 'dinedesk_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_app_password';

-- Only data access (SELECT, INSERT, UPDATE, DELETE) + EXECUTE, which the app needs
-- to CALL sp_checkout and sp_sales_summary. No DROP, ALTER, CREATE or GRANT.
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON dinedesk.* TO 'dinedesk_app'@'localhost';

SHOW GRANTS FOR 'dinedesk_app'@'localhost';
