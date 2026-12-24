// middleware/handleError.js - one place that turns a database error into a safe reply
// the full error goes to the server console only; the browser gets a
// generic message with no SQL, table or column names in it.

// Writes the real database error to the server console (the developer's view).
// The browser never sees this text - only the short message in the reply.
function logDb(err) {
  console.error('[DB error] ' + (err.code || 'no code') + ': ' + (err.sqlMessage || err.message));
}

function handleError(res, err) {
  // Messages we wrote ourselves with SIGNAL SQLSTATE '45000' in the triggers / procedures: safe to show, nothing to log.
  if (err.sqlState === '45000') return res.status(400).json({ error: err.message });
  logDb(err);

  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That value is already in use' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ error: 'It is still used by existing orders, so it cannot be deleted' });
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'A linked record does not exist' });
  if (err.code === 'ER_DATA_TOO_LONG') return res.status(400).json({ error: 'One of the texts is too long' });
  if (err.code === 'ER_WARN_DATA_OUT_OF_RANGE') return res.status(400).json({ error: 'One of the numbers is too large' });

  res.status(500).json({ error: 'Something went wrong' });
}

module.exports = handleError;
module.exports.log = logDb;   // for controllers that answer a duplicate-key error with their own message
