# How checkout works (and why it is safe)

This is the part of the project interviewers ask about. It covers three resume points:
**price tampering**, **payment forgery**, and **overselling and duplicate orders**.

## The three steps

```
Browser                               Backend                                   Razorpay
-------                               -------                                   --------
1. POST /api/payment/order  ------->  startPayment: price the cart from the DB
   { items: [id, size, qty] }         save a "payment attempt"           ------> create order (amount)
                            <-------  { razorpayOrderId, amount, keyId }
2. Razorpay window opens, student pays  -------------------------------------->  payment captured
                            <-------------------------------------------------  payment id + signature
3. POST /api/orders         ------->  placeOrder: check signature, ask Razorpay
   { payment id, signature,           one transaction: reduce stock, save order
     address }              <-------  the saved order
```

Code: `backend/controllers/paymentController.js` (steps 1 and the checks) and
`backend/controllers/orderController.js` (step 3).

## Problem 1: price tampering

**Attack:** a student edits the request in the browser so a ₹899 hoodie costs ₹1.

**Defence:** the browser sends only *which* items and *how many*. `startPayment` looks up every price
in the database, adds up the total itself, and creates the Razorpay order for exactly that amount.
It saves what it priced in `payment_attempts`. Later, `placeOrder` uses that saved copy, not anything
the browser sends.

## Problem 2: payment forgery

**Attack:** someone calls `POST /api/orders` with a made-up payment id, without paying.

**Defence, in `checkPayment`:**
1. **Signature.** Razorpay signs `order_id|payment_id` with our secret key (HMAC-SHA256). Only Razorpay
   and our server know the key, so a faker can't produce a valid signature. We compare with
   `crypto.timingSafeEqual`, which takes the same time whatever the input, so the signature can't be
   guessed one character at a time.
2. **Ask Razorpay directly.** The server fetches the payment from Razorpay and checks that it belongs to
   this order, is `captured`, and is for the amount we saved in step 1.

## Problem 3: overselling one size

**Problem:** two students buy the last M hoodie at the same moment. If the code first *reads*
"stock = 1" and then *writes* "stock = 0", both can read 1 before either writes, and both get the hoodie.

**Defence:** the check and the change are one SQL statement:

```sql
UPDATE product_variants
SET stock = stock - $3
WHERE product_id = $1 AND size = $2 AND stock >= $3
```

PostgreSQL locks the row while it updates it. The second student's UPDATE waits, then sees `stock = 0`,
so `stock >= 1` is false and it changes 0 rows. The code sees `rowCount === 0` and refuses that order.
As a final safety net, `schema.sql` has `CHECK (stock >= 0)`, so stock can never go negative.

All of this runs inside `withTransaction` (`backend/db.js`): reduce the stock of every line, save the
order, save its items, mark the payment attempt used. If any step fails, **all** of it is undone,
including stock already taken for earlier lines.

Lines are processed in a fixed order (product id, then size). If two orders locked the same rows in a
different order, each could wait for the other forever (a deadlock). A fixed order prevents that.

## Problem 4: duplicate orders

**Problem:** the network is slow and the browser sends `POST /api/orders` twice for one payment.

**Defence:**
1. `placeOrder` first looks for an order with this `razorpay_order_id`. If one exists, it returns it.
2. If both requests arrive at exactly the same moment, both can pass that check. The database
   decides: `orders.razorpay_order_id` is `UNIQUE`, so the second INSERT fails, its transaction is
   rolled back (stock included), and the code returns the order that was saved.

## Known gap

If a student pays and closes the tab before step 3, the money is taken but no order is saved.
The fix is a Razorpay **webhook**: Razorpay calls our server directly when a payment is captured,
and the server saves the order from the payment attempt. That is the next feature to build.
