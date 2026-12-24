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
