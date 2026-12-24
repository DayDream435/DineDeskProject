# Changelog

Notable changes to DineDesk, newest first.

## Payment only after the food is served
- `sp_checkout` refuses payment with "Every item must be served before payment" while any order line has a kitchen status other than `served`. Applies to dine-in and pickup orders.
- The cashier page disables **Take payment** with an explanatory message until the kitchen has served every item. The open order refreshes every 10 seconds, so the button unlocks by itself. *Guest asked for the bill* is still allowed at any time.
- To apply this to an existing database, run `sql/03_dinedesk_procedures_triggers.sql` again as root (it only recreates triggers and procedures, no data is lost), or run `database/reset_demo.sql` for a clean start.

## Production-style UI
- Removed the demo quick-fill buttons from the login page and allowed browser password managers.
- Removed technical labels and explanatory notes from the staff-facing pages; staff only see short, friendly messages. Technical detail is written to the server terminal only.

## Hardening and fixes
- **Server crash fixed:** a pickup order whose `customer_name` was not text (for example a number) used to stop the whole server. All input checks now run inside `try`, and text fields are converted with `String(...)` before `.trim()`.
- **Correct status codes:** text that is too long for its column and numbers that are too large now return 400 with a clear message instead of 500. `/api/reports/sales?day=` rejects dates that do not exist (for example 2026-02-31).
- **Role changes take effect at once:** `middleware/auth.js` reads the role from the `users` table on every request, so a demoted user loses access immediately and a deleted user is logged out.
- **No password hash in API responses:** `GET /api/users` no longer returns `password_hash`.
- **Developer-friendly errors:** every database error is printed to the server console as `[DB error] <code>: <sqlMessage>`, while the browser only receives a short generic message.
- **Start-up check:** the server tells you in the terminal which setup step is missing (`.env`, MySQL not running, wrong login, missing tables, port in use).
- The ERD cardinalities now match the schema (`creates` and `hosts` are 0..1 : 0..N because the foreign keys are nullable; `contains` is 1 : 0..N).

## Images and uploads
- Menu item photos and the restaurant logo can be pasted as a link or uploaded from the device; both show a live preview.
- Uploads use `multer`: PNG, JPG, GIF or WEBP up to 2 MB; SVG is refused. Uploads are admin-only.
- The payment QR code can be uploaded, replaced or removed by the admin. The cashier sees it when QR is chosen as the payment method. It is saved with a timestamp in the file name so a replaced QR never comes from the browser cache.

## Database setup
- `database/reset_demo.sql` rebuilds everything in one file: 8 tables, sample data, 4 triggers, 2 stored procedures and the least-privilege `dinedesk_app` account.
- `docs/demo_queries.sql` holds ready-made SELECTs to re-run after each create, update or delete.
- `.env` variables are `DB_HOST`, `DB_USER`, `DB_PASS`, `DB_NAME`, `SESSION_SECRET` and `PORT` (see `.env.example`).
