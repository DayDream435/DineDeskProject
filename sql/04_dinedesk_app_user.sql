-- 04_dinedesk_app_user.sql
-- DineDesk: the least-privilege MySQL account the app connects as. Run as root.
-- The app never connects as root. Replace the password below with your own and put the same value in .env (DB_PASS).

CREATE USER IF NOT EXISTS 'dinedesk_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_app_password';

-- Only data access (SELECT, INSERT, UPDATE, DELETE) + EXECUTE, which the app needs
-- to CALL sp_checkout and sp_sales_summary. No DROP, ALTER, CREATE or GRANT.
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON dinedesk.* TO 'dinedesk_app'@'localhost';

SHOW GRANTS FOR 'dinedesk_app'@'localhost';
