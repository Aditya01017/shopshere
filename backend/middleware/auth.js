// Middleware runs before a controller and can stop the request early.
const jwt = require('jsonwebtoken');
const { query } = require('../db');

// Only lets the request through if it carries a valid login token.
// The browser sends the token in a header like:  Authorization: Bearer <token>
async function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Please log in first.' });
  }
  const token = header.replace('Bearer ', '').trim();

  let payload;
  try {
    // verify() checks the signature and the expiry date. It throws if either is wrong.
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Your login has expired. Please log in again.' });
  }

  // Load the user fresh from the database, so a deleted account or a changed role takes effect at once.
  const result = await query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.id]);
  if (result.rows.length === 0) {
    return res.status(401).json({ message: 'This account no longer exists.' });
  }

  // Controllers can now use req.user.id, req.user.name, req.user.role and so on.
  req.user = result.rows[0];
  next();
}

// Only lets admins through. Always use it after requireLogin.
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only admins can do this.' });
  }
  next();
}

module.exports = { requireLogin, requireAdmin };
