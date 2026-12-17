// Products: anyone can list and view them; admins can add, edit and delete them.
//
// A product is sold in one or more sizes, and every size has its own stock.
// In the database that is one row in `products` plus one row per size in `product_variants`.
const { query, withTransaction } = require('../db');
const { SIZES, toId, cleanText, paiseToRupees, DB_ERRORS } = require('../utils/helpers');
const uploadImage = require('../utils/uploadImage');

// The SQL to read products together with the name of the club that sells them.
const SELECT_PRODUCTS = `
  SELECT p.id, p.name, p.description, p.category, p.price_paise, p.image_url,
         p.extra_image_urls, p.club_id, c.name AS club_name
  FROM products p
  JOIN clubs c ON c.id = p.club_id`;

// Turn database rows into the JSON the website uses, and attach each product's sizes.
// This uses 2 queries in total (not 1 per product), which keeps the page fast.
async function buildProducts(rows) {
  const products = [];
  for (const row of rows) {
    products.push({
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category,
      price: paiseToRupees(row.price_paise),
      imageUrl: row.image_url,
      images: [row.image_url, ...row.extra_image_urls], // every photo, main photo first
      clubId: row.club_id,
      clubName: row.club_name,
      sizes: [], // filled in below, e.g. [{ size: 'M', stock: 10 }]
      totalStock: 0, // filled in below
    });
  }
  if (products.length === 0) {
    return products;
  }

  // Load the sizes of all these products with one query.
  const productIds = products.map((product) => product.id);
  const sizeRows = await query(
    'SELECT product_id, size, stock FROM product_variants WHERE product_id = ANY($1)',
    [productIds],
  );

  for (const product of products) {
    // Go through SIZES in order so they always show as XS, S, M, L ...
    for (const size of SIZES) {
      const sizeRow = sizeRows.rows.find((row) => row.product_id === product.id && row.size === size);
      if (sizeRow) {
        product.sizes.push({ size: sizeRow.size, stock: sizeRow.stock });
        product.totalStock = product.totalStock + sizeRow.stock;
      }
    }
  }
  return products;
}

// Load one product by id. Returns null if it does not exist.
async function findProduct(id) {
  const result = await query(`${SELECT_PRODUCTS} WHERE p.id = $1`, [id]);
  const products = await buildProducts(result.rows);
  return products[0] || null;
}

// Read and check the product form sent by the admin.
// Returns { product } if everything is valid, or { error } with a message to show.
function readProductForm(body) {
  const name = cleanText(body.name);
  const description = cleanText(body.description);
  const category = cleanText(body.category);
  const clubId = toId(body.clubId);
  const price = Number(body.price);

  if (name === '' || description === '' || category === '') {
    return { error: 'Name, description and category are required.' };
  }
  if (!clubId) {
    return { error: 'Please choose a club.' };
  }
  if (!Number.isFinite(price) || price < 0 || price > 1000000) {
    return { error: 'Price must be a number between 0 and 10,00,000.' };
  }

  // The form also carries an image file, so it is sent as "multipart" form data. Form data can
  // only hold text, so the list of sizes arrives as a JSON string: '[{"size":"M","stock":10}]'
  let sizes;
  try {
    sizes = JSON.parse(body.sizes);
  } catch {
    return { error: 'The list of sizes is not valid.' };
  }
  if (!Array.isArray(sizes) || sizes.length === 0) {
    return { error: 'Enter stock for at least one size.' };
  }
  const seenSizes = [];
  for (const entry of sizes) {
    if (!entry) {
      return { error: 'The list of sizes is not valid.' };
    }
    const stock = Number(entry.stock);
    if (!SIZES.includes(entry.size) || seenSizes.includes(entry.size)) {
      return { error: `Size "${entry.size}" is not valid or is listed twice.` };
    }
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
      return { error: `Stock for size ${entry.size} must be a whole number of 0 or more.` };
    }
    seenSizes.push(entry.size);
  }

  return {
    product: {
      name,
      description,
      category,
      clubId,
      pricePaise: Math.round(price * 100), // ₹399.50 -> 39950 paise
      sizes,
    },
  };
}

// Turn database errors into clear messages for the admin form.
function sendProductError(error, res) {
  if (error.code === 'STALE_STOCK') {
    return res.status(409).json({ message: error.message });
  }
  if (error.code === DB_ERRORS.BAD_REFERENCE) {
    return res.status(400).json({ message: 'That club does not exist.' });
  }
  if (error.code === DB_ERRORS.DUPLICATE) {
    return res.status(409).json({ message: 'This club already sells an item with that name.' });
  }
  if (error.code === DB_ERRORS.BREAKS_A_RULE) {
    return res.status(400).json({ message: 'Some product details are not allowed.' });
  }
  throw error; // anything else is unexpected: server.js turns it into a 500 error
}

// GET /api/products            all products, newest first
// GET /api/products?club=3     only club 3's products
async function listProducts(req, res) {
  let sql = SELECT_PRODUCTS;
  const params = [];

  if (req.query.club) {
    const clubId = toId(req.query.club);
    if (!clubId) {
      return res.status(400).json({ message: 'Invalid club id.' });
    }
    sql = sql + ' WHERE p.club_id = $1';
    params.push(clubId);
  }
  sql = sql + ' ORDER BY p.created_at DESC';

  const result = await query(sql, params);
  const products = await buildProducts(result.rows);
  res.json(products);
}

// GET /api/products/:id
async function getProduct(req, res) {
  const id = toId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: 'Invalid product id.' });
  }
  const product = await findProduct(id);
  if (!product) {
    return res.status(404).json({ message: 'Product not found.' });
  }
  res.json(product);
}

// POST /api/products   (admin only, with an image)
async function createProduct(req, res) {
  const form = readProductForm(req.body);
  if (form.error) {
    return res.status(400).json({ message: form.error });
  }
  if (!req.file) {
    return res.status(400).json({ message: 'Please choose a product photo.' });
  }
  const product = form.product;
  const imageUrl = await uploadImage(req.file);

  try {
    // Save the product and its sizes together: if one fails, neither is saved.
    const newId = await withTransaction(async (client) => {
      const result = await client.query(
        `INSERT INTO products (club_id, name, description, category, price_paise, image_url)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [product.clubId, product.name, product.description, product.category, product.pricePaise, imageUrl],
      );
      const productId = result.rows[0].id;

      for (const entry of product.sizes) {
        await client.query(
          'INSERT INTO product_variants (product_id, size, stock) VALUES ($1, $2, $3)',
          [productId, entry.size, Number(entry.stock)],
        );
      }
      return productId;
    });

    res.status(201).json(await findProduct(newId));
  } catch (error) {
    sendProductError(error, res);
  }
}

// PUT /api/products/:id   (admin only, image is optional)
async function updateProduct(req, res) {
  const id = toId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: 'Invalid product id.' });
  }
  const current = await findProduct(id);
  if (!current) {
    return res.status(404).json({ message: 'Product not found.' });
  }
  const form = readProductForm(req.body);
  if (form.error) {
    return res.status(400).json({ message: form.error });
  }
  const product = form.product;

  let originalStock;
  try {
    originalStock = JSON.parse(req.body.originalStock);
  } catch {
    return res.status(400).json({ message: 'Reload the product before editing stock.' });
  }
  if (!originalStock || typeof originalStock !== 'object' || Array.isArray(originalStock)) {
    return res.status(400).json({ message: 'Invalid stock snapshot.' });
  }

  // Keep the old photo unless a new one was sent.
  let imageUrl = current.imageUrl;
  if (req.file) {
    imageUrl = await uploadImage(req.file);
  }

  try {
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE products
         SET club_id = $2, name = $3, description = $4, category = $5,
             price_paise = $6, image_url = $7, updated_at = now()
         WHERE id = $1`,
        [id, product.clubId, product.name, product.description, product.category, product.pricePaise, imageUrl],
      );
      // Lock variants before comparing so a checkout cannot change them between
      // this check and the replacement. A conflict rolls back the product edit too.
      const { rows } = await client.query(
        'SELECT size, stock FROM product_variants WHERE product_id = $1 ORDER BY size FOR UPDATE',
        [id],
      );
      if (rows.length !== Object.keys(originalStock).length ||
          rows.some(({ size, stock }) => String(stock) !== originalStock[size])) {
        const error = new Error('Stock changed while you were editing. Reload and try again.');
        error.code = 'STALE_STOCK';
        throw error;
      }
      // The form always sends the full list of sizes, so replace the old list with the new one.
      await client.query('DELETE FROM product_variants WHERE product_id = $1', [id]);
      for (const entry of product.sizes) {
        await client.query(
          'INSERT INTO product_variants (product_id, size, stock) VALUES ($1, $2, $3)',
          [id, entry.size, Number(entry.stock)],
        );
      }
    });

    res.json(await findProduct(id));
  } catch (error) {
    sendProductError(error, res);
  }
}

// DELETE /api/products/:id   (admin only)
async function deleteProduct(req, res) {
  const id = toId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: 'Invalid product id.' });
  }
  // Its sizes are deleted with it (ON DELETE CASCADE in schema.sql).
  // Old orders keep their own copy of the name and price, so they still show correctly.
  const result = await query('DELETE FROM products WHERE id = $1', [id]);
  if (result.rowCount === 0) {
    return res.status(404).json({ message: 'Product not found.' });
  }
  res.json({ message: 'Product deleted.' });
}

module.exports = { listProducts, getProduct, createProduct, updateProduct, deleteProduct };
