// controllers/tableController.js - dining tables: read for the cashier, full CRUD for the admin
const pool = require('../db');
const handleError = require('../middleware/handleError');

const SECTIONS = ['indoor', 'outdoor', 'bar'];
const STATUSES = ['available', 'occupied', 'needs_bill', 'reserved'];

function validate({ table_number, seat_capacity, section }) {
  if (!table_number || !String(table_number).trim()) return 'Table number is required';
  if (String(table_number).trim().length > 10) return 'Table number is at most 10 characters';
  const seats = Number(seat_capacity);
  if (!Number.isInteger(seats) || seats < 1 || seats > 50) return 'Seats must be a whole number from 1 to 50';
  if (!SECTIONS.includes(section)) return 'Section must be indoor, outdoor or bar';
  return null;
}

// GET /api/tables   each table with its open order (if any), for the cashier's table grid
exports.getAll = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT t.id, t.table_number, t.seat_capacity, t.section, t.status, o.id AS open_order_id
         FROM dining_tables t
         LEFT JOIN orders o ON o.table_id = t.id AND o.status = 'open'
        ORDER BY t.section, t.table_number`);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
};

// POST /api/tables   { table_number, seat_capacity, section }
exports.create = async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ error: problem });
    const { table_number, seat_capacity, section } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO dining_tables (table_number, seat_capacity, section) VALUES (?, ?, ?)',
      [String(table_number).trim(), Number(seat_capacity), section]
    );
    res.status(201).json({ id: result.insertId, message: 'Table added' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') { handleError.log(err); return res.status(409).json({ error: 'That table number already exists' }) }
    handleError(res, err);
  }
};

// PUT /api/tables/:id   { table_number, seat_capacity, section, status }
exports.update = async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ error: problem });
    const { table_number, seat_capacity, section, status } = req.body;
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown table status' });
    const [result] = await pool.execute(
      'UPDATE dining_tables SET table_number = ?, seat_capacity = ?, section = ?, status = ? WHERE id = ?',
      [String(table_number).trim(), Number(seat_capacity), section, status, Number(req.params.id)]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Table not found' });
    res.json({ message: 'Table updated' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') { handleError.log(err); return res.status(409).json({ error: 'That table number already exists' }) }
    handleError(res, err);
  }
};

// DELETE /api/tables/:id   (not while an open order sits at it)
exports.remove = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [open] = await pool.execute("SELECT id FROM orders WHERE table_id = ? AND status = 'open'", [id]);
    if (open.length > 0) return res.status(409).json({ error: 'This table has an open order' });
    const [result] = await pool.execute('DELETE FROM dining_tables WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Table not found' });
    res.json({ message: 'Table deleted' });
  } catch (err) {
    handleError(res, err);
  }
};
