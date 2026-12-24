// server.js - entry point
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const { requireRole, requirePage } = require('./middleware/auth');
const { HOME } = require('./controllers/authController');

const app = express();
app.use(express.json());

// Login sessions. The secret comes from .env, never from the code.
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 },   // one 8-hour shift
}));

// ---- pages. Each one is checked on the server before it is sent. -----
const page = (name) => (req, res) => res.sendFile(path.join(__dirname, 'pages', name));
app.get('/', (req, res) => res.redirect(req.session.user ? HOME[req.session.user.role] : '/login.html'));
app.get('/cashier', requirePage('cashier', 'admin'), page('cashier.html'));
app.get('/kitchen', requirePage('kitchen', 'admin'), page('kitchen.html'));
app.get('/admin', requirePage('admin'), page('admin.html'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') }));   // uploaded photos + QR
app.use(express.static(path.join(__dirname, 'public')));   // login page, style.css, common.js

// ---- API. Who may call what: -------------------------------------------
//            admin  cashier  kitchen
// menu         RW      R        R      (checked per route in routes/menu.js)
// tables       RW      R        -      (routes/tables.js)
// orders       RW      RW       -
// kitchen      RW      -        RW
// users        RW      -        -
// reports      R       -        -
app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/uploads', require('./routes/uploads'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/tables', require('./routes/tables'));
app.use('/api/orders', requireRole('cashier', 'admin'), require('./routes/orders'));
app.use('/api/kitchen', requireRole('kitchen', 'admin'), require('./routes/kitchen'));
app.use('/api/users', requireRole('admin'), require('./routes/users'));
app.use('/api/reports', requireRole('admin'), require('./routes/reports'));

app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
app.use((req, res) => res.status(404).send('Not found'));

// Last safety net: anything that slipped through gets a generic message.
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image must be under 2 MB' });   // from multer
  console.error(err);
  res.status(err.status || 500).json({ error: err.type === 'entity.parse.failed' ? 'Bad request' : 'Something went wrong' });
});

// Start-up check: says in the console exactly which set-up step is missing (never shown in the browser).
async function checkSetup() {
  const pool = require('./db');
  try {
    const [[row]] = await pool.query('SELECT COUNT(*) AS n FROM users');
    if (row.n === 0) console.log('!! The users table is empty: run sql/02_dinedesk_sample_data.sql in Workbench.');
    else console.log(`Database OK: connected as ${process.env.DB_USER}, ${row.n} user account(s).`);
  } catch (err) {
    const hints = {
      ECONNREFUSED: 'MySQL is not running, or not on port 3306. Start the MySQL server first.',
      ER_ACCESS_DENIED_ERROR: 'MySQL refused the login in .env: check DB_USER / DB_PASS, or run sql/04_dinedesk_app_user.sql as root.',
      ER_BAD_DB_ERROR: 'The dinedesk database does not exist: run sql/01 to 04 in Workbench, in order.',
      ER_NO_SUCH_TABLE: 'The tables are missing: run sql/01_dinedesk_schema.sql and sql/02_dinedesk_sample_data.sql.',
      ER_TABLEACCESS_DENIED_ERROR: 'dinedesk_app has no rights on the tables: run sql/04_dinedesk_app_user.sql as root.',
    };
    console.log('!! Cannot use the database (' + err.code + '): ' + (hints[err.code] || err.message));
  }
}

const PORT = Number(process.env.PORT || 3000);
if (require.main === module) {
  if (!process.env.SESSION_SECRET || !process.env.DB_USER) {
    console.log('!! .env is missing or incomplete: it needs DB_USER, DB_PASS, DB_NAME and SESSION_SECRET (see .env.example), then start again.');
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`DineDesk server on http://localhost:${PORT}`);
    checkSetup();
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') console.log(`!! Port ${PORT} is already in use: close the other server, or set PORT=3001 in .env.`);
    else console.error(err);
    process.exit(1);
  });
}
module.exports = app;
