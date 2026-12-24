# DineDesk - Manual Test Cases

A checklist of manual test cases that walk through the main features of DineDesk, with the expected result for each.

Roles: **Admin** (`admin`), **Cashier** (`cashier`), **Kitchen** (`kitchen`) - the sample accounts use the password `<role>1234` (local testing only).
Stack: Node.js + Express + MySQL. Reset the database with `database/reset_demo.sql` before a full run.
The pages have no debug panel. To see an HTTP status, open DevTools (F12) → **Network** tab, or use the Console snippets in the steps; server-side errors appear in the terminal.

| ID | Area | Role | Steps | Expected result | Pass |
|----|------|------|-------|-----------------|:----:|
| TC01 | ERD & schema | - | In MySQL Workbench open the EER diagram of `dinedesk` | 8 entities, 6 relationships named: users 1:N orders, dining_tables 1:N orders, orders 1:N order_items, menu_items 1:N order_items (so `order_items` is the junction of the M:N orders-menu_items), orders 1:0..1 payments, menu_items 1:N menu_price_audit | ☐ |
| TC02 | ERD & schema | - | Open `orders` and `order_items` in schema view; then open `.env` -> `db.js` -> `controllers/orderController.js` | `order_items.order_id` FK -> `orders.id` (CASCADE), `menu_item_id` FK -> `menu_items.id` (RESTRICT); app connects through the pool with `process.env`; the controller joins orders and order_items | ☐ |
| TC03 | CRUD - Create | Cashier | New order: Dine-in, table T2, add Pad Thai x2 + Thai Iced Tea x1, **Send to kitchen** | Order appears in Open orders; `SELECT * FROM orders / order_items` shows the new rows | ☐ |
| TC04 | CRUD - Read + navigation | Cashier, Admin | Cashier: click **Open** on the order (detail with lines and subtotal). Then log in as Admin and move between the Admin and Cashier pages through the top menu | List and detail show correct data; each role sees only its own menu links; navigation works without typing URLs | ☐ |
| TC05 | CRUD - Update | Cashier | In the open order change Pad Thai quantity 2 -> 3 (line still `new`) | UI shows 3; `SELECT` shows quantity 3. After Kitchen starts the line, editing it is refused | ☐ |
| TC06 | CRUD - Delete | Cashier | Remove one line, then **Cancel order** | Row gone from UI and from `order_items` / `orders` | ☐ |
| TC07 | CRUD - Validation | Cashier | Pickup order, phone `abc` (then try sold-out item Mango Sticky Rice) | Clear messages: "Phone must be 9-10 digits starting with 0" / "This menu item is not available"; no row inserted | ☐ |
| TC08 | Access control | Cashier | Menu shows only Cashier. Type `/admin` in the URL. In the browser console run `fetch('/api/users').then(r=>r.status)` | Page: "Access denied". API: **403**. Allowed action: cashier can open orders (200) | ☐ |
| TC09 | Access control | Kitchen, Admin | Kitchen console: `fetch('/api/orders').then(r=>r.status)` and `fetch('/api/tables').then(r=>r.status)`. Then Admin: open `/admin`, `/cashier`, `/kitchen` | Kitchen gets **403** on orders/tables but can use the queue; Admin is allowed on every page | ☐ |
| TC10 | Security | - | Login with username `admin' OR '1'='1` and any password | Login fails: "Invalid username or password" (401); no SQL detail shown | ☐ |
| TC11 | Security | - | Show `db.js` (`process.env`), `.gitignore` (`.env`), a `?` query in a controller, `SELECT username, password_hash FROM users`, and in the `dinedesk_app` connection `SHOW GRANTS` + `DROP TABLE` | No credentials in code; `?` placeholders only; hashes differ per user; DROP -> ERROR 1142 (app does not use root) | ☐ |
| TC12 | Security | Admin | Staff accounts: add username `cashier` (already exists) | Browser shows only "That username is already taken"; the **server terminal** shows `[DB error] ER_DUP_ENTRY: Duplicate entry ...` (detail for the developer only) | ☐ |
| TC13 | Triggers | Cashier, Admin | Cashier: dine-in order on T3. Admin: change a menu price | `dining_tables` shows T3 `occupied` and `order_items.unit_price` filled automatically (BEFORE/AFTER INSERT triggers); `menu_price_audit` has a new row (AFTER UPDATE trigger) | ☐ |
| TC14 | Stored procedure | Cashier, Kitchen, Admin | Open the order while the food is not served: the **Take payment** button is disabled with a message. Kitchen marks every item *Served*. Cashier checks out: cash too low, then enough cash. Admin dashboard Sales | Locked: "Payment is locked: N items are not served yet" (and a direct API call returns 400 "Every item must be served before payment"). After Served: too low -> "Cash tendered is less than the total"; OK -> change shown, row in `payments`, table `available` (`CALL sp_checkout`, one transaction). Dashboard numbers come from `CALL sp_sales_summary` | ☐ |
