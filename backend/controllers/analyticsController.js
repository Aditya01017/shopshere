// Numbers for the admin dashboard: totals, and sales per club.
const { query } = require('../db');
const { paiseToRupees } = require('../utils/helpers');

// GET /api/analytics   (admin only)
async function getStats(req, res) {
  // "::int" turns PostgreSQL's big-number COUNT/SUM results into normal numbers for JavaScript.
  const orders = await query('SELECT COUNT(*)::int AS count, COALESCE(SUM(total_paise), 0)::int AS revenue FROM orders');
  const products = await query('SELECT COUNT(*)::int AS count FROM products');
  const customers = await query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'user'");

  // Sales per club. Each order item remembers which club sold it, so we group by that.
  const byClub = await query(`
    SELECT club_name,
           SUM(qty)::int                    AS units_sold,
           SUM(qty * unit_price_paise)::int AS revenue_paise
    FROM order_items
    GROUP BY club_name
    ORDER BY revenue_paise DESC`);

  const salesByClub = [];
  for (const row of byClub.rows) {
    salesByClub.push({
      clubName: row.club_name,
      unitsSold: row.units_sold,
      revenue: paiseToRupees(row.revenue_paise),
    });
  }

  res.json({
    totalOrders: orders.rows[0].count,
    totalRevenue: paiseToRupees(orders.rows[0].revenue),
    totalProducts: products.rows[0].count,
    totalCustomers: customers.rows[0].count,
    salesByClub,
  });
}

module.exports = { getStats };
