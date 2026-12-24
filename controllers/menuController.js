// controllers/menuController.js - menu items: full CRUD for the admin
const pool = require('../db');
const handleError = require('../middleware/handleError');

// Shared checks for create and update. Returns an error message, or null when the input is fine.
function validate({ name, category, base_price }) {
  if (!String(name || '').trim()) return 'Name is required';
  if (!String(category || '').trim()) return 'Category is required';
  const price = Number(base_price);
  if (base_price === '' || base_price === undefined || Number.isNaN(price) || price < 0) {
    return 'Price must be a number of 0 or more';
  }
  if (price > 999999) return 'Price is too large';
  return null;
}

// GET /api/menu            (every role: cashier picks from it, kitchen sees names)
// GET /api/menu?available=1  only items that can be ordered now
exports.getAll = async (req, res) => {
  try {
    let sql = 'SELECT id, name, category, description, base_price, photo_url, is_available FROM menu_items';
    if (req.query.available === '1') sql += ' WHERE is_available = TRUE';
    sql += ' ORDER BY category, name';
    const [rows] = await pool.execute(sql);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
};

// POST /api/menu   { name, category, description, base_price, photo_url, is_available }
exports.create = async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ error: problem });
    const { name, category, description, base_price, photo_url, is_available } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO menu_items (name, category, description, base_price, photo_url, is_available) VALUES (?, ?, ?, ?, ?, ?)',
      [String(name).trim(), String(category).trim(), description ? String(description) : null, Number(base_price),
        photo_url ? String(photo_url) : null, is_available !== false]
    );
    res.status(201).json({ id: result.insertId, message: 'Menu item added' });
  } catch (err) {
    handleError(res, err);
  }
};

// PUT /api/menu/:id   same body as create. A price change is logged by trg_menu_price_audit.
exports.update = async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ error: problem });
    const { name, category, description, base_price, photo_url, is_available } = req.body;
    const [result] = await pool.execute(
      'UPDATE menu_items SET name = ?, category = ?, description = ?, base_price = ?, photo_url = ?, is_available = ? WHERE id = ?',
      [String(name).trim(), String(category).trim(), description ? String(description) : null, Number(base_price),
        photo_url ? String(photo_url) : null, is_available !== false, Number(req.params.id)]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Menu item not found' });
    res.json({ message: 'Menu item updated' });
  } catch (err) {
    handleError(res, err);
  }
};

// PATCH /api/menu/:id/availability   { is_available: true|false }
exports.setAvailability = async (req, res) => {
  try {
    if (typeof req.body.is_available !== 'boolean') return res.status(400).json({ error: 'is_available must be true or false' });
    const [result] = await pool.execute(
      'UPDATE menu_items SET is_available = ? WHERE id = ?', [req.body.is_available, Number(req.params.id)]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Menu item not found' });
    res.json({ message: req.body.is_available ? 'Item is available' : 'Item is sold out' });
  } catch (err) {
    handleError(res, err);
  }
};

// DELETE /api/menu/:id   (refused with 409 when old orders use the item - mark it sold out instead)
exports.remove = async (req, res) => {
  try {
    const [result] = await pool.execute('DELETE FROM menu_items WHERE id = ?', [Number(req.params.id)]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Menu item not found' });
    res.json({ message: 'Menu item deleted' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ error: 'This item is on past orders, so it cannot be deleted. Mark it sold out instead.' });
    }
    handleError(res, err);
  }
};

// GET /api/menu/price-history   rows written by the trg_menu_price_audit trigger
exports.priceHistory = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT a.id, m.name, a.old_price, a.new_price, a.changed_at
         FROM menu_price_audit a JOIN menu_items m ON m.id = a.menu_item_id
        ORDER BY a.changed_at DESC, a.id DESC LIMIT 20`);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
};
