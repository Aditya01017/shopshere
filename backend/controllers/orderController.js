// Orders: save a paid order, show a student their orders, and let an admin manage all orders.
const { query, withTransaction } = require('../db');
const { toId, cleanText, paiseToRupees, DB_ERRORS } = require('../utils/helpers');
const { checkPayment } = require('./paymentController');
const sendEmail = require('../utils/sendEmail');

// An order can only move forward, one step at a time: Pending -> Shipped -> Delivered.
const NEXT_STATUS = {
  Pending: 'Shipped',
  Shipped: 'Delivered',
};

// Read the delivery address from the request. Returns null if a field is missing.
function readAddress(input) {
  if (!input) {
    return null;
  }
  const address = {
    fullName: cleanText(input.fullName),
    street: cleanText(input.street),
    city: cleanText(input.city),
    postalCode: cleanText(input.postalCode),
    country: cleanText(input.country),
  };
  for (const value of Object.values(address)) {
    if (value === '' || value.length > 150) {
      return null;
    }
  }
  return address;
}

// Turn order rows into the JSON the website uses, and attach each order's items (2 queries in total).
async function buildOrders(rows) {
  const orders = [];
  for (const row of rows) {
    orders.push({
      id: row.id,
      userId: row.user_id,
      customerName: row.customer_name, // only filled in for the admin's list
      totalAmount: paiseToRupees(row.total_paise),
      status: row.status,
      paymentId: row.payment_id,
      createdAt: row.created_at,
      address: {
        fullName: row.ship_full_name,
        street: row.ship_street,
        city: row.ship_city,
        postalCode: row.ship_postal_code,
        country: row.ship_country,
      },
      items: [], // filled in below
    });
  }
  if (orders.length === 0) {
    return orders;
  }

  const orderIds = orders.map((order) => order.id);
  const itemRows = await query('SELECT * FROM order_items WHERE order_id = ANY($1) ORDER BY id', [orderIds]);
  for (const item of itemRows.rows) {
    const order = orders.find((o) => o.id === item.order_id);
    order.items.push({
      productId: item.product_id,
      name: item.product_name,
      clubName: item.club_name,
      size: item.size,
      qty: item.qty,
      price: paiseToRupees(item.unit_price_paise),
    });
  }
  return orders;
}

// Load the order that was paid with this Razorpay order id, or null.
async function findOrderByRazorpayId(razorpayOrderId) {
  const result = await query('SELECT * FROM orders WHERE razorpay_order_id = $1', [razorpayOrderId]);
  const orders = await buildOrders(result.rows);
  return orders[0] || null;
}

// Sort cart lines by product id, then size.
// Why: if two orders lock the same rows in a different order, each can end up waiting for the
// other forever (a "deadlock"). When everyone locks rows in the same order, that can't happen.
function sortLines(lines) {
  const sorted = lines.slice(); // copy, so we don't change the original
  sorted.sort((a, b) => {
    if (a.productId !== b.productId) {
      return a.productId - b.productId;
    }
    return a.size.localeCompare(b.size);
  });
  return sorted;
}

// POST /api/orders   (logged in)
// body: { razorpay_order_id, razorpay_payment_id, razorpay_signature, address }
// Called by the browser after the student pays in the Razorpay window.
async function placeOrder(req, res) {
  const razorpayOrderId = cleanText(req.body.razorpay_order_id);
  const paymentId = cleanText(req.body.razorpay_payment_id);
  const signature = cleanText(req.body.razorpay_signature);
  const address = readAddress(req.body.address);

  if (razorpayOrderId === '' || paymentId === '' || signature === '') {
    return res.status(400).json({ message: 'Payment details are missing.' });
  }
  if (!address) {
    return res.status(400).json({ message: 'Please fill in every field of the delivery address.' });
  }

  // DUPLICATE ORDERS, part 1: if this payment already created an order (for example the
  // browser sent the request twice), return that order instead of making a second one.
  const existingOrder = await findOrderByRazorpayId(razorpayOrderId);
  if (existingOrder) {
    if (existingOrder.userId === req.user.id && existingOrder.paymentId === paymentId) {
      return res.json(existingOrder);
    }
    return res.status(409).json({ message: 'This payment has already been used.' });
  }

  // Find what we priced in startPayment. It must belong to this user and not be used or expired.
  const attemptResult = await query(
    `SELECT * FROM payment_attempts
     WHERE razorpay_order_id = $1 AND user_id = $2 AND status = 'pending' AND expires_at > now()`,
    [razorpayOrderId, req.user.id],
  );
  const attempt = attemptResult.rows[0];
  if (!attempt) {
    return res.status(400).json({ message: 'This payment session has expired or is not yours.' });
  }

  // PAYMENT FORGERY: check the signature and ask Razorpay if the money really arrived.
  const paymentError = await checkPayment(razorpayOrderId, paymentId, signature, attempt.amount_paise);
  if (paymentError) {
    return res.status(400).json({ message: paymentError });
  }

  let newOrderId;
  try {
    // Everything below happens in ONE transaction: reduce the stock of every line, save the order,
    // save its items and mark the payment attempt as used. If any step fails, nothing is saved.
    newOrderId = await withTransaction(async (client) => {
      const lines = sortLines(attempt.items);

      // OVERSELLING: reduce the stock only if enough is left, in ONE statement.
      // PostgreSQL locks the row while it updates it, so if two students buy the last
      // hoodie at the same moment, the second UPDATE sees stock = 0 and changes nothing.
      for (const line of lines) {
        const result = await client.query(
          `UPDATE product_variants
           SET stock = stock - $3
           WHERE product_id = $1 AND size = $2 AND stock >= $3`,
          [line.productId, line.size, line.qty],
        );
        if (result.rowCount === 0) {
          const error = new Error(`Sorry, ${line.name} (size ${line.size}) sold out while you were paying.`);
          error.status = 409;
          throw error; // this undoes the whole transaction
        }
      }

      const orderResult = await client.query(
        `INSERT INTO orders (user_id, razorpay_order_id, payment_id, total_paise,
                             ship_full_name, ship_street, ship_city, ship_postal_code, ship_country)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [req.user.id, razorpayOrderId, paymentId, attempt.amount_paise,
          address.fullName, address.street, address.city, address.postalCode, address.country],
      );
      const orderId = orderResult.rows[0].id;

      for (const line of lines) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, club_id, product_name, club_name, size, qty, unit_price_paise)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [orderId, line.productId, line.clubId, line.name, line.clubName, line.size, line.qty, line.pricePaise],
        );
      }

      await client.query(
        "UPDATE payment_attempts SET status = 'completed' WHERE razorpay_order_id = $1",
        [razorpayOrderId],
      );
      return orderId;
    });
  } catch (error) {
    if (error.status === 409) {
      return res.status(409).json({ message: error.message });
    }
    // DUPLICATE ORDERS, part 2: two identical requests arrived at the same moment. The
    // UNIQUE rule on orders.razorpay_order_id let only one of them in. Return that one.
    if (error.code === DB_ERRORS.DUPLICATE) {
      const order = await findOrderByRazorpayId(razorpayOrderId);
      if (order && order.userId === req.user.id) {
        return res.json(order);
      }
      return res.status(409).json({ message: 'This payment has already been used.' });
    }
    throw error;
  }

  const result = await query('SELECT * FROM orders WHERE id = $1', [newOrderId]);
  const orders = await buildOrders(result.rows);
  const order = orders[0];

  // Send a confirmation email. We don't wait for it: a slow email should not slow down checkout.
  sendEmail(
    req.user.email,
    'Your PEC Merch order',
    `Hi ${req.user.name},\n\nYour order #${order.id} is paid. Total: ₹${order.totalAmount}.\n` +
      `It will be delivered to: ${address.street}, ${address.city}.\n\nThanks for shopping with PEC Merch!`,
  );

  res.status(201).json(order);
}

// GET /api/orders/mine   (logged in) - the student's own orders, newest first
async function listMyOrders(req, res) {
  const result = await query('SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
  res.json(await buildOrders(result.rows));
}

// GET /api/orders?page=1   (admin only) - every order, 50 per page, newest first
async function listAllOrders(req, res) {
  const pageSize = 50;
  const page = toId(req.query.page) || 1;
  const result = await query(
    `SELECT o.*, u.name AS customer_name
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ORDER BY o.created_at DESC
     LIMIT $1 OFFSET $2`,
    [pageSize, (page - 1) * pageSize],
  );
  res.json(await buildOrders(result.rows));
}

// PUT /api/orders/:id/status   (admin only)   body: { status }
async function updateOrderStatus(req, res) {
  const id = toId(req.params.id);
  const newStatus = req.body.status;
  if (!id || !['Pending', 'Shipped', 'Delivered'].includes(newStatus)) {
    return res.status(400).json({ message: 'Please send a valid order id and status.' });
  }

  const current = await query('SELECT status FROM orders WHERE id = $1', [id]);
  if (current.rows.length === 0) {
    return res.status(404).json({ message: 'Order not found.' });
  }
  const currentStatus = current.rows[0].status;

  if (newStatus !== currentStatus) {
    if (NEXT_STATUS[currentStatus] !== newStatus) {
      return res.status(409).json({
        message: `An order that is ${currentStatus} cannot be moved to ${newStatus}. Orders go Pending → Shipped → Delivered.`,
      });
    }
    // "AND status = $3" makes sure nobody else changed the status since we read it a moment ago.
    const update = await query(
      'UPDATE orders SET status = $2 WHERE id = $1 AND status = $3',
      [id, newStatus, currentStatus],
    );
    if (update.rowCount === 0) {
      return res.status(409).json({ message: 'Someone else just changed this order. Refresh and try again.' });
    }
  }

  res.json({ id, status: newStatus });
}

module.exports = { placeOrder, listMyOrders, listAllOrders, updateOrderStatus };
