import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { formatDate, formatPrice } from '../utils/format';
import { api } from '../api';
import '../styles/admin.css';

function MyOrders() {
  const { user, logout } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadOrders() {
      try {
        setOrders(await api('/orders/mine', { token: user.token }));
      } catch (err) {
        if (err.status === 401) {
          logout(); // the login has expired; App.jsx will send them to the login page
        }
        setError(err.message);
      }
      setLoading(false);
    }
    loadOrders();
  }, [user, logout]);

  return (
    <>
      <div className="admin-header">
        <div>
          <h1 className="page-title">My orders</h1>
          <p className="muted">{user.name}, {user.email}</p>
        </div>
      </div>

      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {loading && <p className="muted">Loading your orders…</p>}

      {!loading && !error && orders.length === 0 && (
        <div className="empty-state">
          <p>You haven&apos;t placed any orders yet.</p>
          <Link to="/shop" className="btn">Browse the shop</Link>
        </div>
      )}

      <div className="order-list">
        {orders.map((order) => (
          <article key={order.id} className="panel order-card">
            <header>
              <div>
                <h2>Order #{order.id}</h2>
                <p className="muted">Placed {formatDate(order.createdAt)}</p>
              </div>
              {/* status-pending, status-shipped or status-delivered: each has its own colour in the CSS */}
              <span className={`status status-${order.status.toLowerCase()}`}>{order.status}</span>
            </header>
            <ul>
              {order.items.map((item, index) => (
                <li key={index}>
                  <span>{item.name}, size {item.size}</span>
                  <span className="muted">× {item.qty}</span>
                </li>
              ))}
            </ul>
            <footer>
              <span className="muted">Total paid</span>
              <strong>{formatPrice(order.totalAmount)}</strong>
            </footer>
          </article>
        ))}
      </div>
    </>
  );
}

export default MyOrders;
