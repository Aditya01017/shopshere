// Fills the database with an admin account, the clubs and some sample products.
// Run it with:  npm run seed   (from the backend folder, or from the project root)
//
// It is safe to run more than once: rows that already exist are skipped, never duplicated.
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { pool, query, setupDatabase } = require('./db');

const ADMIN_EMAIL = 'admin@pecmerch.example';

const { CLUBS, PRODUCTS } = require('./catalog');

async function seed() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword) {
    throw new Error('Set SEED_ADMIN_PASSWORD in backend/.env first. It becomes the admin\'s password.');
  }

  await setupDatabase();

  // 1. The admin account. "ON CONFLICT DO NOTHING" skips it if it already exists.
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ('Admin User', $1, $2, 'admin')
     ON CONFLICT (email) DO NOTHING`,
    [ADMIN_EMAIL, passwordHash],
  );

  // 2. The clubs. We remember each club's id so products can point to it.
  const clubIdBySlug = {};
  for (const club of CLUBS) {
    await query(
      'INSERT INTO clubs (name, slug, description) VALUES ($1, $2, $3) ON CONFLICT (slug) DO NOTHING',
      [club.name, club.slug, club.description],
    );
    const result = await query('SELECT id FROM clubs WHERE slug = $1', [club.slug]);
    clubIdBySlug[club.slug] = result.rows[0].id;
  }

  // 3. The products and their sizes.
  let added = 0;
  for (const product of PRODUCTS) {
    // 'acm-2027-hoodie-1.jpg' -> '/products/acm-2027-hoodie-1.jpg'
    const photoUrls = product.photos.map((file) => `/products/${file}`);
    const result = await query(
      `INSERT INTO products (club_id, name, description, category, price_paise, image_url, extra_image_urls)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (club_id, name) DO NOTHING
       RETURNING id`,
      [clubIdBySlug[product.club], product.name, product.description, product.category,
        product.price * 100, photoUrls[0], photoUrls.slice(1)],
    );
    if (result.rows.length === 0) {
      continue; // this product was already in the database
    }
    const productId = result.rows[0].id;
    for (const size of Object.keys(product.stock)) {
      await query(
        'INSERT INTO product_variants (product_id, size, stock) VALUES ($1, $2, $3)',
        [productId, size, product.stock[size]],
      );
    }
    added = added + 1;
  }

  console.log(`Seed finished. Admin login: ${ADMIN_EMAIL}. ${CLUBS.length} clubs, ${added} new products added.`);
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
