// Small helpers used by more than one controller.

// The only sizes a product can be sold in (schema.sql has the same list).
const SIZES = ['One Size', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];

// Turn an id from the URL or the request body into a number.
// Returns null if it is not a valid id, e.g. "abc", "-3" or "1.5".
function toId(value) {
  const id = Number(value);
  // 2147483647 is the largest number a PostgreSQL SERIAL id can hold.
  if (Number.isInteger(id) && id > 0 && id <= 2147483647) {
    return id;
  }
  return null;
}

// Read a text field from the request body. Returns '' if it is missing or not text.
function cleanText(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim();
}

// Prices are stored in paise (whole numbers) so money maths is always exact.
// ₹399.00 is stored as 39900. The API sends rupees to the browser.
function paiseToRupees(paise) {
  return paise / 100;
}

// PostgreSQL error codes we handle on purpose.
const DB_ERRORS = {
  DUPLICATE: '23505', // a UNIQUE rule was broken, e.g. the same email twice
  BAD_REFERENCE: '23503', // a foreign key points at a row that doesn't exist
  STILL_IN_USE: '23001', // tried to delete a row that other rows still need
  BREAKS_A_RULE: '23514', // a CHECK rule was broken, e.g. a negative price
};

module.exports = { SIZES, toId, cleanText, paiseToRupees, DB_ERRORS };
