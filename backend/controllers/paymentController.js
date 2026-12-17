// Starting a Razorpay payment, and checking that a payment is real.
//
// How checkout works (the full story is in docs/HOW_CHECKOUT_WORKS.md):
//   1. startPayment (this file): the server works out the price itself and asks Razorpay for an "order".
//   2. The browser opens the Razorpay window and the student pays.
//   3. placeOrder (orderController.js): the server checks the payment is real, then saves the order.
const crypto = require('crypto');
const Razorpay = require('razorpay');
const { query } = require('../db');
const { SIZES, toId } = require('../utils/helpers');

const MAX_QTY_PER_LINE = 20;

// Connect to Razorpay with our keys. Returns null if the keys are not set in .env.
function getRazorpay() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return null;
  }
  // This is a demo project, so it refuses live keys: real money can never be charged.
  if (!keyId.startsWith('rzp_test_')) {
    throw new Error('Only Razorpay TEST keys (rzp_test_...) are allowed in this project.');
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

// Check the cart the browser sent: [{ productId, size, qty }, ...]
// We only trust WHICH items and HOW MANY. Prices from the browser are ignored on purpose.
// Returns the cleaned list, or null if anything is wrong.
function readCart(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return null;
  }
  const lines = [];
  for (const item of items) {
    if (!item) {
      return null;
    }
    const productId = toId(item.productId);
    const size = item.size;
    const qty = Number(item.qty);
    if (!productId || !SIZES.includes(size) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_LINE) {
      return null;
    }

    // If the same product and size appears twice, add the quantities together.
    const sameLine = lines.find((line) => line.productId === productId && line.size === size);
    if (sameLine) {
      sameLine.qty = sameLine.qty + qty;
      if (sameLine.qty > MAX_QTY_PER_LINE) {
        return null;
      }
    } else {
      lines.push({ productId, size, qty });
    }
  }
  return lines;
}

// POST /api/payment/order   (logged in)   body: { items: [{ productId, size, qty }] }
// Works out the total ON THE SERVER, creates a Razorpay order for exactly that amount,
// and remembers what was priced (a "payment attempt") so the order can be saved later.
async function startPayment(req, res) {
  const razorpay = getRazorpay();
  if (!razorpay) {
    return res.status(503).json({ message: 'Payments are not set up. Add the Razorpay test keys to backend/.env.' });
  }
  const cart = readCart(req.body.items);
  if (!cart) {
    return res.status(400).json({ message: 'Your cart is not valid. Each item can have a quantity from 1 to 20.' });
  }

  // Price every line using the database, never the browser.
  const pricedItems = [];
  let totalPaise = 0;
  for (const line of cart) {
    const result = await query(
      `SELECT p.name, p.price_paise, p.club_id, c.name AS club_name, v.stock
       FROM products p
       JOIN clubs c ON c.id = p.club_id
       JOIN product_variants v ON v.product_id = p.id AND v.size = $2
       WHERE p.id = $1`,
      [line.productId, line.size],
    );
    const product = result.rows[0];
    if (!product) {
      return res.status(409).json({ message: `An item in your cart (size ${line.size}) is no longer sold.` });
    }
    if (product.stock < line.qty) {
      return res.status(409).json({ message: `Only ${product.stock} of ${product.name} (${line.size}) left.` });
    }

    totalPaise = totalPaise + product.price_paise * line.qty;
    // We copy the name, club and price now, so the saved order stays correct even if the product changes later.
    pricedItems.push({
      productId: line.productId,
      clubId: product.club_id,
      name: product.name,
      clubName: product.club_name,
      size: line.size,
      qty: line.qty,
      pricePaise: product.price_paise,
    });
  }
  if (totalPaise < 100) {
    return res.status(400).json({ message: 'The order total must be at least ₹1.' });
  }

  // Ask Razorpay to create an order for this exact amount (in paise).
  let razorpayOrder;
  try {
    razorpayOrder = await razorpay.orders.create({
      amount: totalPaise,
      currency: 'INR',
      receipt: `pecmerch-${Date.now()}`,
    });
  } catch (error) {
    // The Razorpay library puts its reason in error.error.description, e.g. "Authentication failed".
    const reason = error.error ? error.error.description : error.message;
    console.error('Razorpay order failed:', reason);
    return res.status(502).json({ message: 'Could not reach Razorpay. Please try again.' });
  }

  // Remember what we priced. It expires after 24 hours.
  await query(
    `INSERT INTO payment_attempts (razorpay_order_id, user_id, items, amount_paise, expires_at)
     VALUES ($1, $2, $3, $4, now() + interval '24 hours')`,
    [razorpayOrder.id, req.user.id, JSON.stringify(pricedItems), totalPaise],
  );

  // The browser needs these to open the Razorpay payment window.
  res.status(201).json({
    razorpayOrderId: razorpayOrder.id,
    amountPaise: totalPaise,
    totalAmount: totalPaise / 100,
    keyId: process.env.RAZORPAY_KEY_ID, // the PUBLIC key id; the secret never leaves the server
  });
}

// Check that a payment really happened and is for the right amount.
// Returns null if everything is fine, or an error message if not.
async function checkPayment(razorpayOrderId, paymentId, signature, expectedPaise) {
  const razorpay = getRazorpay();
  if (!razorpay) {
    return 'Payments are not set up on the server.';
  }

  // Check 1: the signature.
  // Razorpay signs "<order id>|<payment id>" with our secret key. Only Razorpay and our
  // server know that key, so a faker cannot make a valid signature.
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${paymentId}`)
    .digest('hex');
  const expected = Buffer.from(expectedSignature);
  const received = Buffer.from(String(signature));
  // timingSafeEqual compares in constant time, so an attacker can't guess the signature
  // one character at a time by measuring how long the comparison takes.
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    return 'The payment signature is not valid.';
  }

  // Check 2: ask Razorpay directly about this payment.
  let payment;
  try {
    payment = await razorpay.payments.fetch(paymentId);
  } catch (error) {
    const reason = error.error ? error.error.description : error.message;
    console.error('Razorpay payment lookup failed:', reason);
    return 'Could not confirm the payment with Razorpay.';
  }
  if (payment.order_id !== razorpayOrderId) {
    return 'This payment belongs to a different order.';
  }
  if (payment.status !== 'captured') {
    return 'The payment has not been completed.';
  }
  if (payment.amount !== expectedPaise || payment.currency !== 'INR') {
    return 'The amount paid does not match the order total.';
  }
  return null; // all good
}

module.exports = { startPayment, checkPayment };
