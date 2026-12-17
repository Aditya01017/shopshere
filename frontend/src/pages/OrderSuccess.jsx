import { Link, useLocation } from 'react-router-dom';

function OrderSuccess() {
  // Checkout passes the new order's id when it navigates here.
  const location = useLocation();
  const orderId = location.state ? location.state.orderId : null;

  return (
    <div className="panel" style={{ maxWidth: '560px', margin: '24px auto', textAlign: 'center' }}>
      <p className="status status-delivered" style={{ marginBottom: '16px' }}>Payment received</p>
      <h1 style={{ fontSize: '2.25rem', marginBottom: '12px' }}>Order placed</h1>
      <p className="muted" style={{ marginBottom: '28px' }}>
        {orderId && `Order #${orderId} is saved. `}You can follow its status under My orders.
        This was a test-mode payment, so no money was charged.
      </p>
      <div className="hero-actions" style={{ justifyContent: 'center' }}>
        <Link to="/my-orders" className="btn">View my orders</Link>
        <Link to="/shop" className="btn btn-secondary">Keep shopping</Link>
      </div>
    </div>
  );
}

export default OrderSuccess;
