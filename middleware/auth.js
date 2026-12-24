// middleware/auth.js - who may call what
// The role is read from the users table on every request, so hiding a button in the page
// is never the only check, and a role change or deleted account takes effect at once.
const pool = require('../db');
const handleError = require('./handleError');

// Returns the logged-in user's current role, or null when not logged in (or the account was deleted).
async function currentRole(req) {
  const user = req.session.user;
  if (!user) return null;
  const [rows] = await pool.execute('SELECT role FROM users WHERE id = ?', [user.id]);
  if (rows.length === 0) {
    req.session.destroy(() => {});
    return null;
  }
  user.role = rows[0].role;
  return user.role;
}

// For /api/... routes: 401 if not logged in, 403 if the role is not allowed.
exports.requireRole = (...roles) => async (req, res, next) => {
  try {
    const role = await currentRole(req);
    if (!role) return res.status(401).json({ error: 'Please log in' });
    if (!roles.includes(role)) return res.status(403).json({ error: 'Access denied for role ' + role });
    next();
  } catch (err) {
    handleError(res, err);
  }
};

// For the HTML pages: send the browser to the login page instead of a JSON error.
exports.requirePage = (...roles) => async (req, res, next) => {
  try {
    const role = await currentRole(req);
    if (!role) return res.redirect('/login.html');
    if (!roles.includes(role)) return res.status(403).send(
      '<p style="font-family:system-ui;padding:24px">Access denied: the <b>' + role +
      '</b> role cannot open this page. <a href="/">Back</a></p>');
    next();
  } catch (err) {
    handleError(res, err);
  }
};

// Every role that may log in.
exports.ANY = ['admin', 'cashier', 'kitchen'];
