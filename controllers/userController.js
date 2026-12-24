// controllers/userController.js - admin manages staff accounts (CRUD on users)
// New passwords are hashed with bcrypt BEFORE the INSERT.
const bcrypt = require('bcryptjs');
const pool = require('../db');
const handleError = require('../middleware/handleError');

const ROLES = ['admin', 'cashier', 'kitchen'];

// GET /api/users
exports.getAll = async (req, res) => {
  try {
    // password_hash is never sent to the browser. Show it in Workbench instead.
    const [rows] = await pool.execute('SELECT id, username, full_name, role, created_at FROM users ORDER BY id');
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
};

// POST /api/users   { username, full_name, role, password }
exports.create = async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const full_name = String(req.body.full_name || '').trim();
    const password = String(req.body.password || '');
    const { role } = req.body;
    if (!username || !full_name) return res.status(400).json({ error: 'Username and full name are required' });
    if (!ROLES.includes(role)) return res.status(400).json({ error: 'Role must be admin, cashier or kitchen' });
    if (password.length < 8) return res.status(400).json({ error: 'Password needs at least 8 characters' });

    const hash = await bcrypt.hash(password, 10);                 // hash BEFORE the INSERT
    const [result] = await pool.execute(
      'INSERT INTO users (username, full_name, role, password_hash) VALUES (?, ?, ?, ?)',
      [username, full_name, role, hash]
    );
    res.status(201).json({ id: result.insertId, message: 'Account created' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') { handleError.log(err); return res.status(409).json({ error: 'That username is already taken' }) }
    handleError(res, err);
  }
};

// PUT /api/users/:id   { full_name, role, password? }   (password left empty = keep the old one)
exports.update = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const full_name = String(req.body.full_name || '').trim();
    const password = String(req.body.password || '');
    const { role } = req.body;
    if (!full_name) return res.status(400).json({ error: 'Full name is required' });
    if (!ROLES.includes(role)) return res.status(400).json({ error: 'Role must be admin, cashier or kitchen' });
    if (id === req.session.user.id && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot remove your own admin role' });
    }

    let result;
    if (password) {
      if (password.length < 8) return res.status(400).json({ error: 'Password needs at least 8 characters' });
      const hash = await bcrypt.hash(password, 10);
      [result] = await pool.execute(
        'UPDATE users SET full_name = ?, role = ?, password_hash = ? WHERE id = ?', [full_name, role, hash, id]
      );
    } else {
      [result] = await pool.execute(
        'UPDATE users SET full_name = ?, role = ? WHERE id = ?', [full_name, role, id]
      );
    }
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User updated' });
  } catch (err) {
    handleError(res, err);
  }
};

// DELETE /api/users/:id
exports.remove = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.session.user.id) return res.status(400).json({ error: 'You cannot delete your own account' });
    const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted' });
  } catch (err) {
    handleError(res, err);
  }
};
