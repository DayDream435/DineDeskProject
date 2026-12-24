// controllers/profileController.js - the one restaurant_profile row (name shown in every header)
const pool = require('../db');
const handleError = require('../middleware/handleError');

// GET /api/profile   (no login needed: the login page shows the restaurant name)
exports.get = async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT id, name, address, logo_url FROM restaurant_profile WHERE id = 1');
    res.json(rows[0] || { name: 'DineDesk' });
  } catch (err) {
    handleError(res, err);
  }
};

// PUT /api/profile   { name, address, logo_url }
exports.update = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const { address, logo_url } = req.body;
    if (!name) return res.status(400).json({ error: 'Restaurant name is required' });
    await pool.execute(
      'UPDATE restaurant_profile SET name = ?, address = ?, logo_url = ? WHERE id = 1',
      [name, address ? String(address) : null, logo_url ? String(logo_url) : null]
    );
    res.json({ message: 'Profile saved' });
  } catch (err) {
    handleError(res, err);
  }
};
