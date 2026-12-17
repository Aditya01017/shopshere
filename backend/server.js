// The starting point of the backend. Run it with:  npm run dev   (from the backend folder)
//
// What happens to a request, in order:
//   security headers -> CORS -> read JSON body -> rate limit -> routes.js -> a controller
// If a controller throws an error, the error handler at the bottom sends a 500 response.

// Load the settings from backend/.env into process.env. This must run first.
require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { query, setupDatabase } = require('./db');
const { generalLimit } = require('./middleware/limits');
const routes = require('./routes');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET in backend/.env must be at least 32 characters long.');
}

const app = express();

// Helmet adds security headers. The Content Security Policy lists the only websites the page
// may load scripts, frames, fonts and images from (our own site, Razorpay and Google Fonts).
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'https://checkout.razorpay.com'],
      'frame-src': ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
      'connect-src': ["'self'", 'https://api.razorpay.com'],
      'img-src': ["'self'", 'data:', 'https:'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
    },
  },
}));

// CORS: which websites may call this API from the browser. In development that is the React app.
const allowedSites = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',');
app.use(cors({ origin: allowedSites }));

// Read JSON request bodies into req.body (max 100 KB).
app.use(express.json({ limit: '100kb' }));
// If a request has no body, use an empty object, so controllers can always read req.body.something.
app.use((req, res, next) => {
  if (!req.body) {
    req.body = {};
  }
  next();
});

// Every API URL starts with /api. See routes.js for the full list.
app.use('/api', generalLimit, routes);
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'There is no API route at this URL.' });
});

// In production the backend also serves the built React app (frontend/dist).
if (process.env.NODE_ENV === 'production') {
  const distFolder = path.join(__dirname, '..', 'frontend', 'dist');
  app.use(express.static(distFolder));
  app.use((req, res) => {
    res.sendFile(path.join(distFolder, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.send('PEC Merch API is running. Open the React app on http://localhost:3000');
  });
}

// The error handler. Express 5 sends any error thrown inside an async controller here.
// It has 4 parameters; that is how Express knows it handles errors.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  // multer (image upload) errors are the user's fault, e.g. a file that is too big.
  if (error.name === 'MulterError' || error.message === 'Please upload a JPG, PNG or WebP image.') {
    return res.status(400).json({ message: error.message });
  }
  console.error('Unexpected error:', error);
  res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
});

// Payment attempts that were never paid expire after 24 hours. Delete old ones every hour.
async function deleteExpiredPaymentAttempts() {
  try {
    await query('DELETE FROM payment_attempts WHERE expires_at < now()');
  } catch (error) {
    console.error('Could not delete expired payment attempts:', error.message);
  }
}

async function start() {
  await setupDatabase();
  deleteExpiredPaymentAttempts();
  setInterval(deleteExpiredPaymentAttempts, 60 * 60 * 1000);

  const port = process.env.PORT || 5000;
  app.listen(port, () => {
    console.log(`API running on http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error('The server could not start:', error.message);
  process.exit(1);
});
