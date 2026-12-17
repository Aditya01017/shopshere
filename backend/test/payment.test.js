const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const Razorpay = require('razorpay');

test('verify checkout against the captured payment', async (t) => {
  process.env.RAZORPAY_KEY_ID = 'rzp_test_fixture';
  process.env.RAZORPAY_KEY_SECRET = 'fixture';
  const signature = createHmac('sha256', 'fixture').update('order_1|pay_1').digest('hex');
  const paid = { order_id: 'order_1', amount: 15000, currency: 'INR', status: 'captured' };
  let response = paid;
  const fetch = t.mock.fn(async () => response);
  const original = require.cache[require.resolve('razorpay')];
  // Replace only the provider for this isolated test process.
  original.exports = class { payments = { fetch }; };
  const verify = require('../controllers/paymentController').checkPayment;
  original.exports = Razorpay;
  const run = (sig = signature) => verify('order_1', 'pay_1', sig, 15000);
  assert.match(await run('invalid'), /signature/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(await run(), null);
  for (const [change, reason] of [
    [{ order_id: 'order_2' }, /different order/],
    [{ status: 'authorized' }, /not been completed/],
    [{ amount: 1 }, /amount/],
    [{ currency: 'USD' }, /amount/],
  ]) {
    response = { ...paid, ...change };
    assert.match(await run(), reason);
  }
  process.env.RAZORPAY_KEY_ID = 'rzp_live_fixture';
  await assert.rejects(run(), /TEST keys/);
});
