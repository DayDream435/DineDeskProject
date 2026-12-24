// controllers/authController.js - log in, log out, who am I
const bcrypt = require('bcryptjs');
const pool = require('../db');
const handleError = require('../middleware/handleError');

// Each role lands on its own page after login.
const HOME = { admin: '/admin', cashier: '/cashier', kitchen: '/kitchen' };

// POST /api/auth/login   { username, password }
exports.login = async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    if (!username || !password) return res.status(400).json({ error: 'Enter a username and password' });

    const [rows] = await pool.execute(
      'SELECT id, username, full_name, password_hash, role FROM users WHERE username = ?', [username]
    );
    const user = rows[0];
    const ok = user && await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      // same message for 'no such user' and 'wrong password'
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    req.session.user = { id: user.id, username: user.username, full_name: user.full_name, role: user.role };
    res.json({ ...req.session.user, home: HOME[user.role] });     // never send password_hash back
  } catch (err) {
    handleError(res, err);
  }
};

// POST /api/auth/logout
exports.logout = (req, res) => {
  req.session.destroy(() => res.json({ message: 'Logged out' }));
};

// GET /api/auth/me -> the logged-in user, or 401. Read again from the table so a role change shows at once.
exports.me = async (req, res) => {
  try {
    if (!req.session.user) return res.status(401).json({ error: 'Please log in' });
    const [rows] = await pool.execute(
      'SELECT id, username, full_name, role FROM users WHERE id = ?', [req.session.user.id]
    );
    if (rows.length === 0) return res.status(401).json({ error: 'Please log in' });
    req.session.user = rows[0];
    res.json({ ...rows[0], home: HOME[rows[0].role] });
  } catch (err) {
    handleError(res, err);
  }
};

exports.HOME = HOME;
