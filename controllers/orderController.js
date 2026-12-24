// controllers/orderController.js - the cashier's orders: create, read, change, cancel, pay
// Prices are never taken from the browser: trg_order_items_before_insert copies them from menu_items,
// and sp_checkout adds them up when the order is paid.
const pool = require('../db');
const handleError = require('../middleware/handleError');

// Checks one cart line. Returns an error message, or null when the line is fine.
function checkLine({ menu_item_id, quantity }) {
  if (!Number.isInteger(Number(menu_item_id)) || Number(menu_item_id) < 1) return 'Pick a menu item';
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 50) return 'Quantity must be a whole number from 1 to 50';
  return null;
}

// GET /api/orders   open orders with their table, item count and running total
exports.getOpen = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT o.id, o.order_type, o.table_id, t.table_number, t.status AS table_status,
              o.customer_name, o.customer_phone, o.opened_at, u.full_name AS created_by,
              COUNT(oi.id) AS line_count, COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS subtotal,
              COALESCE(SUM(oi.status <> 'served'), 0) AS not_served
         FROM orders o
         LEFT JOIN dining_tables t ON t.id = o.table_id
         LEFT JOIN users u         ON u.id = o.created_by
         LEFT JOIN order_items oi  ON oi.order_id = o.id
        WHERE o.status = 'open'
        GROUP BY o.id, t.table_number, t.status, u.full_name
        ORDER BY o.opened_at`);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
};

// GET /api/orders/:id   one order with its lines (and its payment once paid)
exports.getOne = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [orders] = await pool.execute(
      `SELECT o.*, t.table_number
         FROM orders o LEFT JOIN dining_tables t ON t.id = o.table_id
        WHERE o.id = ?`, [id]);
    if (orders.length === 0) return res.status(404).json({ error: 'Order not found' });
    const [items] = await pool.execute(
      `SELECT oi.id, oi.menu_item_id, m.name, oi.quantity, oi.unit_price, oi.status, oi.special_instructions,
              oi.quantity * oi.unit_price AS line_total
         FROM order_items oi JOIN menu_items m ON m.id = oi.menu_item_id
        WHERE oi.order_id = ? ORDER BY oi.id`, [id]);
    const [payments] = await pool.execute('SELECT * FROM payments WHERE order_id = ?', [id]);
    res.json({ ...orders[0], items, payment: payments[0] || null });
  } catch (err) {
    handleError(res, err);
  }
};

// POST /api/orders
//   dine-in: { order_type:'dine_in', table_id, items:[{ menu_item_id, quantity, special_instructions }] }
//   pickup:  { order_type:'pickup', customer_name, customer_phone, items:[...] }
// The order and all its lines are written in one transaction: either everything is saved or nothing.
exports.create = async (req, res) => {
  const { order_type, table_id, items } = req.body;
  const customer_name = String(req.body.customer_name || '').trim();
  const customer_phone = String(req.body.customer_phone || '');

  if (!['dine_in', 'pickup'].includes(order_type)) return res.status(400).json({ error: 'Choose dine-in or pickup' });
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'The cart is empty' });
  for (const line of items) {
    const problem = checkLine(line || {});
    if (problem) return res.status(400).json({ error: problem });
  }
  if (order_type === 'dine_in' && !Number(table_id)) return res.status(400).json({ error: 'Pick a table' });
  if (order_type === 'pickup') {
    if (!customer_name) return res.status(400).json({ error: 'Customer name is required for pickup' });
    if (!/^0\d{8,9}$/.test(customer_phone)) return res.status(400).json({ error: 'Phone must be 9-10 digits starting with 0' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    if (order_type === 'dine_in') {
      // Lock the table row so two cashiers cannot seat the same table at once.
      const [tables] = await conn.execute('SELECT status FROM dining_tables WHERE id = ? FOR UPDATE', [Number(table_id)]);
      if (tables.length === 0) { await conn.rollback(); return res.status(404).json({ error: 'Table not found' }); }
      if (tables[0].status !== 'available') {
        await conn.rollback();
        return res.status(409).json({ error: 'That table is not available' });
      }
    }

    // trg_orders_after_insert marks the table occupied.
    const [result] = await conn.execute(
      'INSERT INTO orders (order_type, table_id, customer_name, customer_phone, created_by) VALUES (?, ?, ?, ?, ?)',
      order_type === 'dine_in'
        ? ['dine_in', Number(table_id), null, null, req.session.user.id]
        : ['pickup', null, customer_name, customer_phone, req.session.user.id]
    );
    const orderId = result.insertId;

    for (const line of items) {
      // unit_price is left out on purpose: the trigger fills it from menu_items.
      await conn.execute(
        'INSERT INTO order_items (order_id, menu_item_id, quantity, special_instructions) VALUES (?, ?, ?, ?)',
        [orderId, Number(line.menu_item_id), Number(line.quantity), line.special_instructions ? String(line.special_instructions) : null]
      );
    }

    await conn.commit();
    res.status(201).json({ id: orderId, message: 'Order sent to the kitchen' });
  } catch (err) {
    if (conn) await conn.rollback();
    handleError(res, err);
  } finally {
    if (conn) conn.release();
  }
};

// Loads the order and checks it is still open. Sends the error and returns null when it is not.
async function openOrder(res, id) {
  const [rows] = await pool.execute('SELECT id, status FROM orders WHERE id = ?', [id]);
  if (rows.length === 0) { res.status(404).json({ error: 'Order not found' }); return null; }
  if (rows[0].status !== 'open') { res.status(409).json({ error: 'This order is already paid' }); return null; }
  return rows[0];
}

// POST /api/orders/:id/items   { menu_item_id, quantity, special_instructions }   add a line to an open order
exports.addItem = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const problem = checkLine(req.body);
    if (problem) return res.status(400).json({ error: problem });
    if (!(await openOrder(res, id))) return;
    const [result] = await pool.execute(
      'INSERT INTO order_items (order_id, menu_item_id, quantity, special_instructions) VALUES (?, ?, ?, ?)',
      [id, Number(req.body.menu_item_id), Number(req.body.quantity), req.body.special_instructions ? String(req.body.special_instructions) : null]
    );
    res.status(201).json({ id: result.insertId, message: 'Item added' });
  } catch (err) {
    handleError(res, err);
  }
};

// PUT /api/orders/:id/items/:itemId   { quantity, special_instructions }   only before the kitchen starts it
exports.updateItem = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const qty = Number(req.body.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) return res.status(400).json({ error: 'Quantity must be a whole number from 1 to 50' });
    if (!(await openOrder(res, id))) return;
    const [result] = await pool.execute(
      "UPDATE order_items SET quantity = ?, special_instructions = ? WHERE id = ? AND order_id = ? AND status = 'new'",
      [qty, req.body.special_instructions ? String(req.body.special_instructions) : null, Number(req.params.itemId), id]
    );
    if (result.affectedRows === 0) return res.status(409).json({ error: 'The kitchen has already started this item' });
    res.json({ message: 'Item updated' });
  } catch (err) {
    handleError(res, err);
  }
};

// DELETE /api/orders/:id/items/:itemId   only before the kitchen starts it
exports.removeItem = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!(await openOrder(res, id))) return;
    const [result] = await pool.execute(
      "DELETE FROM order_items WHERE id = ? AND order_id = ? AND status = 'new'", [Number(req.params.itemId), id]
    );
    if (result.affectedRows === 0) return res.status(409).json({ error: 'The kitchen has already started this item' });
    res.json({ message: 'Item removed' });
  } catch (err) {
    handleError(res, err);
  }
};

// PATCH /api/orders/:id/request-bill   the guests asked for the bill: table turns 'needs_bill'
exports.requestBill = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!(await openOrder(res, id))) return;
    await pool.execute(
      "UPDATE dining_tables t JOIN orders o ON o.table_id = t.id SET t.status = 'needs_bill' WHERE o.id = ?", [id]
    );
    res.json({ message: 'Table marked as needs bill' });
  } catch (err) {
    handleError(res, err);
  }
};

// DELETE /api/orders/:id   cancel an open order (lines go with it: ON DELETE CASCADE).
// trg_orders_after_delete frees the table.
exports.cancel = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!(await openOrder(res, id))) return;
    await pool.execute("DELETE FROM orders WHERE id = ? AND status = 'open'", [id]);
    res.json({ message: 'Order cancelled' });
  } catch (err) {
    handleError(res, err);
  }
};

// POST /api/orders/:id/checkout   { tip, discount, method: 'cash'|'qr', cash_tendered }
// All the money logic lives in the stored procedure sp_checkout (one transaction).
exports.checkout = async (req, res) => {
  try {
    const tip = Number(req.body.tip || 0);
    const discount = Number(req.body.discount || 0);
    const { method } = req.body;
    if ([tip, discount].some((n) => Number.isNaN(n) || n < 0)) {
      return res.status(400).json({ error: 'Tip and discount must be numbers of 0 or more' });
    }
    if (!['cash', 'qr'].includes(method)) return res.status(400).json({ error: 'Payment method must be cash or QR' });
    const cash = method === 'cash' ? Number(req.body.cash_tendered) : null;
    if (method === 'cash' && Number.isNaN(cash)) return res.status(400).json({ error: 'Enter the cash received' });

    const [results] = await pool.execute('CALL sp_checkout(?, ?, ?, ?, ?)',
      [Number(req.params.id), tip, discount, method, cash]);
    res.json({ message: 'Payment recorded', payment: results[0][0] });
  } catch (err) {
    handleError(res, err);      // e.g. 'Cash tendered is less than the total' from the procedure
  }
};
