-- demo_queries.sql - ready-made queries for checking the database while you click through the app.
-- Open this file in a Workbench query tab, put the cursor on a line and press Ctrl+Enter.
-- After every create / update / delete in the app, re-run the matching SELECT to see the change.
USE dinedesk;

-- ---- CRUD on orders (TC03, TC05, TC06) ----
SELECT * FROM orders ORDER BY id DESC LIMIT 5;
SELECT oi.id, oi.order_id, m.name, oi.quantity, oi.unit_price, oi.status
FROM order_items oi JOIN menu_items m ON m.id = oi.menu_item_id ORDER BY oi.id DESC LIMIT 10;

-- ---- TC01/TC02: PK and FK of two linked tables ----
SELECT table_name, column_name, constraint_name, referenced_table_name, referenced_column_name
FROM information_schema.key_column_usage
WHERE table_schema = 'dinedesk' AND table_name IN ('orders', 'order_items') ORDER BY table_name, constraint_name;

-- ---- TC13 triggers ----
SELECT id, table_number, status FROM dining_tables;            -- occupied after a dine-in order, available after cancel/checkout
SELECT * FROM menu_price_audit ORDER BY id DESC LIMIT 5;       -- trg_menu_price_audit
SELECT id, base_price, is_available FROM menu_items;           -- for the price edit / sold-out item

-- ---- TC14 stored procedure ----
SELECT * FROM payments ORDER BY id DESC LIMIT 3;               -- written by sp_checkout
CALL sp_sales_summary(CURDATE());                              -- same call the admin dashboard makes

-- ---- TC11 passwords are hashed (bcrypt) ----
SELECT username, role, password_hash FROM users;

-- ---- TC11 least privilege: run these in the dinedesk_app connection, not root ----
-- (Do not press 'run all' on this file as root: the DROP line below is commented out for safety.)
SELECT CURRENT_USER();
SHOW GRANTS;
-- DROP TABLE dinedesk.payments;   -- expected ERROR 1142 DROP command denied. Left commented on purpose: select it and run it ONLY in the dinedesk_app connection (as root it would really drop the table).
