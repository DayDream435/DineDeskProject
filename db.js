// db.js - one shared connection pool for the whole app
// the login comes from .env (never typed here), and it is the
// least-privilege dinedesk_app account from sql/04_dinedesk_app_user.sql, not root.
require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,       // DECIMAL columns come back as numbers, not strings
});

module.exports = pool;
