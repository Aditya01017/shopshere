// Everything the app needs to talk to PostgreSQL.
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// A "pool" keeps a few database connections open and reuses them,
// so we don't open a brand-new connection for every request.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Run one SQL statement.
// Always pass user input as params ($1, $2, ...), never by joining strings.
// That way PostgreSQL treats the input as data, which stops SQL injection.
async function query(sql, params) {
  return pool.query(sql, params);
}

// Run several SQL statements as ONE transaction: either all of them are saved, or none are.
// Example: when an order is placed we reduce stock AND save the order. If saving the order
// fails, the stock change must be undone too. A transaction does that for us.
//
// Usage:
//   await withTransaction(async (client) => {
//     await client.query('UPDATE ...');
//     await client.query('INSERT ...');
//   });
async function withTransaction(work) {
  // A transaction must use the same connection for every statement, so we borrow one from the pool.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT'); // everything worked: save it all
    return result;
  } catch (error) {
    await client.query('ROLLBACK'); // something failed: undo it all
    throw error;
  } finally {
    client.release(); // give the connection back to the pool
  }
}

// Create the tables (if they don't exist yet) by running schema.sql.
async function setupDatabase() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing. Copy backend/.env.example to backend/.env and fill it in.');
  }
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schema);
  console.log('Connected to PostgreSQL and the tables are ready.');
}

module.exports = { pool, query, withTransaction, setupDatabase };
