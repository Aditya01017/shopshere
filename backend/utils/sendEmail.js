// Sends a plain-text email through Gmail.
// If GMAIL_USER / GMAIL_PASS are not set in .env, it just skips the email (the shop still works).
const nodemailer = require('nodemailer');

async function sendEmail(to, subject, text) {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS) {
    console.log(`Email skipped (Gmail is not set up): "${subject}"`);
    return;
  }

  try {
    const mailer = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS, // a Gmail "App Password", not your normal password
      },
    });
    await mailer.sendMail({
      from: `"PEC Merch" <${process.env.GMAIL_USER}>`,
      to,
      subject,
      text,
    });
    console.log(`Email sent: "${subject}"`);
  } catch (error) {
    // A failed email must never break an order, so we only log it.
    console.error('Email failed:', error.message);
  }
}

module.exports = sendEmail;
