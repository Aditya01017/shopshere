import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import AdminNav from '../components/AdminNav';
import { formatDate, formatPrice } from '../utils/format';
import { api } from '../api';
import '../styles/admin.css';

function AdminOrders() {
  const { user } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadOrders() {
      try {
        setOrders(await api('/orders', { token: user.token })); // the 50 newest orders
      } catch (err) {
        setError(err.message);
      }
      setLoading(false);
    }
    loadOrders();
  }, [user]);

  async function changeStatus(orderId, newStatus) {
    setError('');
    try {
      await api(`/orders/${orderId}/status`, { method: 'PUT', token: user.token, body: { status: newStatus } });
      // Update just this order in the table.
      const updated = orders.map((order) => {
        if (order.id === orderId) {
          return { ...order, status: newStatus };
        }
        return order;
      });
      setOrders(updated);
    } catch (err) {
      // e.g. "An order that is Pending cannot be moved to Delivered."
      setError(err.message);
    }
  }

  return (
    <>
      <div className="admin-header">
        <h1 className="page-title">Orders</h1>
      </div>
      <AdminNav />
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {!loading && orders.length === 0 && <p className="empty-state">No orders yet. Paid test orders appear here.</p>}

      {orders.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th className="num">Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>#{order.id}<br /><small className="muted">{formatDate(order.createdAt)}</small></td>
                  <td>{order.customerName}</td>
                  <td>{order.items.map((item) => `${item.name} (${item.size}) × ${item.qty}`).join(', ')}</td>
                  <td className="num">{formatPrice(order.totalAmount)}</td>
                  <td>
                    <select
                      className="input"
                      aria-label={`Status of order ${order.id}`}
                      value={order.status}
                      onChange={(e) => changeStatus(order.id, e.target.value)}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default AdminOrders;
