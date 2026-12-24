# DineDesk — Restaurant Point-of-Sale System

A lightweight, white-label restaurant POS web app. A cashier builds an order, sends it straight to a live kitchen queue, and records payment against the same order — all backed by one MySQL database, with the business rules enforced **inside the database** (triggers + a transactional stored procedure), not just in the web page.

> Built as the final project for *CSS326 Database Programming Laboratory* at SIIT, Thammasat University (team of four).

<!-- Add screenshots here, e.g.: ![Cashier](docs/screenshots/cashier.png) -->

## Features

- **Three roles** — `admin`, `cashier`, `kitchen`. The server re-checks the role on every request (read from the `users` table), so demoting or deleting a user takes effect immediately.
- **Cashier** — dine-in (table grid with live status) or pickup orders; searchable menu with photos; per-item notes; edit/remove lines the kitchen hasn't started; "guest asked for the bill"; checkout with tip, discount, cash (change calculated) or QR (restaurant's QR shown); receipt.
- **Kitchen** — live queue, oldest first; each line moves *New → Preparing → Ready → Served* with one click (status is per line, so a drink can be served while a main is still cooking). Concurrent clicks on the same line are detected and refused.
- **Admin** — daily sales dashboard (revenue, tips, discounts, cash vs QR, top 5 items), menu CRUD with photo upload and availability toggle, automatic price-change log, dining tables, staff accounts, restaurant profile (name, address, logo) and payment QR.
- **Payment is locked until every item is served.**

## Tech stack

Node.js · Express · MySQL 8 (`mysql2`) · `express-session` · `bcryptjs` · `multer` · plain HTML/CSS/JavaScript front end.

## Database design

8 tables (see [docs/ERD.md](docs/ERD.md) for the diagram): `restaurant_profile`, `users`, `dining_tables`, `menu_items`, `orders`, `order_items`, `payments`, `menu_price_audit`.

| Object | What it enforces |
|---|---|
| `sp_checkout` (stored procedure) | Settles an order in one transaction: locks the order, rejects paid/empty/unserved orders, computes subtotal + tip − discount, checks cash covers the total, inserts the payment, marks the order paid, frees the table. Any error rolls everything back. |
| `sp_sales_summary` (stored procedure) | Aggregates for one day (orders, revenue, tips, discounts, cash/QR counts, top 5 items). |
| `trg_order_items_before_insert` | Refuses lines on a paid order or an unavailable item; snapshots the current menu price into `unit_price`. |
| `trg_orders_after_insert` / `trg_orders_after_delete` | Table becomes `occupied` on a new dine-in order and `available` when it is cancelled. |
| `trg_menu_price_audit` | Logs old and new price whenever a menu item's price changes. |

## Security

- Passwords stored as salted **bcrypt** hashes; hashes are never sent to the browser.
- Server-side sessions (`httpOnly`, `sameSite` cookie, 8-hour shift).
- **Parameterized queries** (`?` placeholders) everywhere — no string-built SQL.
- The app connects as a **least-privilege MySQL user** (`SELECT/INSERT/UPDATE/DELETE/EXECUTE` only — no `DROP`, `ALTER`, `CREATE`, `GRANT`), never as root.
- Database errors are logged to the server console only; clients get short generic messages.
- Uploads limited to PNG/JPG/GIF/WEBP ≤ 2 MB (SVG refused); admin-only.

## Getting started

**Prerequisites:** Node.js 18+ and MySQL 8.

**1. Create the database** (run as a MySQL admin, in order):

```
sql/01_dinedesk_schema.sql
sql/02_dinedesk_sample_data.sql
sql/03_dinedesk_procedures_triggers.sql
sql/04_dinedesk_app_user.sql      # edit the password first!
```

Before running `04`, replace `CHANGE_ME_app_password` with a password of your own. (`database/reset_demo.sql` rebuilds everything in one go — edit the same password there.)

**2. Configure and run**

```bash
cp .env.example .env     # Windows: copy .env.example .env
# set DB_PASS (the password you chose in step 1) and SESSION_SECRET
npm install
npm run dev              # http://localhost:3000
```

Generate a session secret with: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`

**Demo accounts** (from the sample data — for local testing only; change or delete them before any real use):

| Account | Password | Lands on |
|---|---|---|
| `admin` | `admin1234` | /admin (can also open Cashier and Kitchen) |
| `cashier` | `cashier1234` | /cashier |
| `kitchen` | `kitchen1234` | /kitchen |

## Project structure

```
server.js          app setup, sessions, route/role table
db.js              MySQL connection pool (credentials from .env)
middleware/        auth (role checks), error handling
routes/ controllers/   REST API
pages/ public/     HTML pages, shared JS, CSS
sql/               schema, sample data, procedures & triggers, app user
database/          reset_demo.sql — full rebuild in one file
docs/              ERD, test cases, demo queries
requests.http      ready-made API calls (incl. ones that must return 403)
```

## API overview

| Method | Route | Roles |
|---|---|---|
| POST / GET | `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` | anyone |
| GET · PUT | `/api/profile` | anyone · admin |
| GET | `/api/menu` | all |
| POST / PUT / PATCH / DELETE | `/api/menu`, `/api/menu/:id`, `/api/menu/:id/availability` · GET `/api/menu/price-history` | admin |
| GET | `/api/tables` | admin, cashier |
| POST / PUT / DELETE | `/api/tables`, `/api/tables/:id` | admin |
| GET / POST / PATCH / DELETE | `/api/orders…` (items, request-bill, cancel) | admin, cashier |
| POST | `/api/orders/:id/checkout` → `CALL sp_checkout` | admin, cashier |
| GET / PATCH | `/api/kitchen/queue`, `/api/kitchen/items/:id/advance` | admin, kitchen |
| GET / POST / PUT / DELETE | `/api/users…` | admin |
| GET | `/api/reports/sales?day=`, `/api/reports/payments` | admin |
| POST / DELETE | `/api/uploads/image`, `/api/uploads/qr` | admin |

## Team

Pokpong Doungvara · Peeraphat Leechaimongkhol · Siravit Sanprasert · Pannawit Tangratkhana

## Documentation

- [ERD](docs/ERD.md) · [Test cases](docs/TEST_CASES.md) · [Demo queries](docs/demo_queries.sql) · [Changelog](CHANGES.md)

---

© 2026 Pokpong Doungvara, Peeraphat Leechaimongkhol, Siravit Sanprasert, Pannawit Tangratkhana. All rights reserved.
