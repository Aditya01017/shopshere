// Every URL the API has, in one place.
// Read a line like this:   METHOD  URL   who-can-call-it   function-that-runs
const express = require('express');
const { requireLogin, requireAdmin } = require('./middleware/auth');
const { loginLimit, checkoutLimit } = require('./middleware/limits');
const { uploadOneImage } = require('./middleware/upload');

const auth = require('./controllers/authController');
const clubs = require('./controllers/clubController');
const products = require('./controllers/productController');
const payment = require('./controllers/paymentController');
const orders = require('./controllers/orderController');
const analytics = require('./controllers/analyticsController');

const router = express.Router();

// Accounts
router.post('/auth/register', loginLimit, auth.register);
router.post('/auth/login', loginLimit, auth.login);
router.get('/auth/users', requireLogin, requireAdmin, auth.listUsers);

// Clubs
router.get('/clubs', clubs.listClubs);
router.post('/clubs', requireLogin, requireAdmin, clubs.createClub);
router.delete('/clubs/:id', requireLogin, requireAdmin, clubs.deleteClub);

// Products
router.get('/products', products.listProducts);
router.get('/products/:id', products.getProduct);
router.post('/products', requireLogin, requireAdmin, uploadOneImage, products.createProduct);
router.put('/products/:id', requireLogin, requireAdmin, uploadOneImage, products.updateProduct);
router.delete('/products/:id', requireLogin, requireAdmin, products.deleteProduct);

// Checkout: step 1 starts the payment, step 2 saves the order after the student has paid
router.post('/payment/order', requireLogin, checkoutLimit, payment.startPayment);
router.post('/orders', requireLogin, checkoutLimit, orders.placeOrder);

// Orders
router.get('/orders/mine', requireLogin, orders.listMyOrders);
router.get('/orders', requireLogin, requireAdmin, orders.listAllOrders);
router.put('/orders/:id/status', requireLogin, requireAdmin, orders.updateOrderStatus);

// Admin dashboard numbers
router.get('/analytics', requireLogin, requireAdmin, analytics.getStats);

module.exports = router;
