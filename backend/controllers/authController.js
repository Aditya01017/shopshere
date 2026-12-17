// Sign up, log in, and the admin's list of users.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const { cleanText, DB_ERRORS } = require('../utils/helpers');

// Make a login token that says "this is user number <id>". It stops working after 1 day.
function makeToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

// A very simple email check: something@something.something
function looksLikeEmail(email) {
  return email.includes('@') && email.includes('.') && !email.includes(' ');
}

// POST /api/auth/register   body: { name, email, password }
async function register(req, res) {
  const name = cleanText(req.body.name);
  const email = cleanText(req.body.email).toLowerCase();
  const password = String(req.body.password || '');

  if (name === '' || !looksLikeEmail(email)) {
    return res.status(400).json({ message: 'Please enter your name and a valid email.' });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: 'Password must be 8 to 128 characters long.' });
  }

  // Never save the real password. bcrypt turns it into a one-way "hash".
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const result = await query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, role',
      [name, email, passwordHash],
    );
    const user = result.rows[0];
    res.status(201).json({ ...user, token: makeToken(user.id) });
  } catch (error) {
    // The email column is UNIQUE, so the database itself refuses a second account with the same email.
    if (error.code === DB_ERRORS.DUPLICATE) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    throw error;
  }
}

// POST /api/auth/login   body: { email, password }
async function login(req, res) {
  const email = cleanText(req.body.email).toLowerCase();
  const password = String(req.body.password || '');

  const result = await query('SELECT * FROM users WHERE email = $1', [email]);
  const user = result.rows[0];

  // Same message for "no such email" and "wrong password", so nobody can find out which emails have accounts.
  if (!user) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }
  const passwordIsCorrect = await bcrypt.compare(password, user.password_hash);
  if (!passwordIsCorrect) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: makeToken(user.id),
  });
}

// GET /api/auth/users   (admin only)
async function listUsers(req, res) {
  const result = await query(
    'SELECT id, name, email, role, created_at AS "createdAt" FROM users ORDER BY created_at DESC',
  );
  res.json(result.rows);
}

module.exports = { register, login, listUsers };
