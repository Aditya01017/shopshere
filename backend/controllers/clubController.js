// Clubs: list them, and let an admin add or delete one.
const { query } = require('../db');
const { toId, cleanText, DB_ERRORS } = require('../utils/helpers');

// "Music Club" -> "music-club". Used in nice-looking URLs.
function makeSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // anything that is not a letter or digit becomes "-"
    .replace(/^-|-$/g, ''); // remove "-" from the start and the end
}

// GET /api/clubs
async function listClubs(req, res) {
  // LEFT JOIN keeps clubs that have no products yet (their count is 0).
  const result = await query(
    `SELECT c.id, c.name, c.slug, c.description, COUNT(p.id)::int AS "productCount"
     FROM clubs c
     LEFT JOIN products p ON p.club_id = c.id
     GROUP BY c.id
     ORDER BY c.name`,
  );
  res.json(result.rows);
}

// POST /api/clubs   (admin only)   body: { name, description }
async function createClub(req, res) {
  const name = cleanText(req.body.name);
  const description = cleanText(req.body.description);
  const slug = makeSlug(name);

  if (name === '' || slug === '' || name.length > 80) {
    return res.status(400).json({ message: 'Please enter a club name (up to 80 characters).' });
  }

  try {
    const result = await query(
      'INSERT INTO clubs (name, slug, description) VALUES ($1, $2, $3) RETURNING id, name, slug, description',
      [name, slug, description],
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === DB_ERRORS.DUPLICATE) {
      return res.status(409).json({ message: 'A club with this name already exists.' });
    }
    throw error;
  }
}

// DELETE /api/clubs/:id   (admin only)
async function deleteClub(req, res) {
  const id = toId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: 'Invalid club id.' });
  }

  try {
    const result = await query('DELETE FROM clubs WHERE id = $1', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Club not found.' });
    }
    res.json({ message: 'Club deleted.' });
  } catch (error) {
    // schema.sql says a club with products cannot be deleted (ON DELETE RESTRICT).
    if (error.code === DB_ERRORS.STILL_IN_USE || error.code === DB_ERRORS.BAD_REFERENCE) {
      return res.status(409).json({ message: 'Delete or move this club\'s products first.' });
    }
    throw error;
  }
}

module.exports = { listClubs, createClub, deleteClub };
