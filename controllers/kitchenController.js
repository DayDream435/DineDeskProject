// controllers/kitchenController.js - the live kitchen queue: New -> Preparing -> Ready -> Served
const pool = require('../db');
const handleError = require('../middleware/handleError');

const NEXT = { new: 'preparing', preparing: 'ready', ready: 'served' };

// GET /api/kitchen/queue   every line of an open order that is not served yet, oldest order first
exports.queue = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT oi.id, oi.order_id, o.order_type, t.table_number, o.customer_name, o.opened_at,
              m.name, oi.quantity, oi.status, oi.special_instructions
         FROM order_items oi
         JOIN orders o             ON o.id = oi.order_id
         JOIN menu_items m         ON m.id = oi.menu_item_id
         LEFT JOIN dining_tables t ON t.id = o.table_id
        WHERE o.status = 'open' AND oi.status <> 'served'
        ORDER BY o.opened_at, oi.order_id, oi.id`);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
};

// PATCH /api/kitchen/items/:id/advance   move one line to its next stage
exports.advance = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute('SELECT status FROM order_items WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Item not found' });
    const next = NEXT[rows[0].status];
    if (!next) return res.status(409).json({ error: 'This item is already served' });

    // "AND status = ?" makes sure nobody moved it in the meantime.
    const [result] = await pool.execute(
      'UPDATE order_items SET status = ? WHERE id = ? AND status = ?', [next, id, rows[0].status]
    );
    if (result.affectedRows === 0) return res.status(409).json({ error: 'Someone else just updated this item' });
    res.json({ id, status: next });
  } catch (err) {
    handleError(res, err);
  }
};
