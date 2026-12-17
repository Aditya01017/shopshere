// Rate limits: stop one computer from sending too many requests (for example, guessing passwords).
const rateLimit = require('express-rate-limit');

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Every /api request: at most 300 per 15 minutes from one IP address.
const generalLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 300,
  message: { message: 'Too many requests. Please wait a few minutes.' },
});

// Log in and sign up: at most 10 tries per 15 minutes.
const loginLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  message: { message: 'Too many login attempts. Please try again later.' },
});

// Starting a payment and saving an order: at most 20 per 15 minutes.
const checkoutLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 20,
  message: { message: 'Too many checkout attempts. Please try again later.' },
});

module.exports = { generalLimit, loginLimit, checkoutLimit };
