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
