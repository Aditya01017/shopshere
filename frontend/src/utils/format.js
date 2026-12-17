// Show a rupee amount the Indian way: 1299 -> "₹1,299", 99.5 -> "₹99.50".
export function formatPrice(amount) {
  const value = Number(amount) || 0;
  let decimals = 2;
  if (Number.isInteger(value)) {
    decimals = 0;
  }
  return '₹' + value.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: 2 });
}

// Show a date like "11 Dec 2026".
export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
