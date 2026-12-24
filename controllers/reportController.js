// controllers/reportController.js - admin dashboard numbers (calls sp_sales_summary)
const pool = require('../db');
const handleError = require('../middleware/handleError');

// GET /api/reports/sales?day=YYYY-MM-DD   (default: today)
exports.sales = async (req, res) => {
  try {
    const now = new Date();                                       // local date, same clock as MySQL NOW()
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    const day = req.query.day || today;
    // The pattern checks the shape; the Date check refuses days that do not exist, like 2026-02-31.
    const real = new Date(day + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== day) {
      return res.status(400).json({ error: 'Day must be a real date like 2026-11-20' });
    }
    const [results] = await pool.execute('CALL sp_sales_summary(?)', [day]);
    res.json({ day, summary: results[0][0], top_items: results[1] });
  } catch (err) {
    handleError(res, err);
  }
};

// GET /api/reports/payments   the 20 latest payments
exports.payments = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.id, p.order_id, o.order_type, t.table_number, o.customer_name,
              p.subtotal, p.tip_amount, p.discount_amount, p.total, p.method, p.change_due, p.created_at
         FROM payments p
         JOIN orders o             ON o.id = p.order_id
         LEFT JOIN dining_tables t ON t.id = o.table_id
        ORDER BY p.created_at DESC, p.id DESC LIMIT 20`);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
};
