// The row of buttons at the top of every admin page.
import { Link } from 'react-router-dom';
import '../styles/admin.css';

function AdminNav() {
  return (
    <nav className="admin-nav" aria-label="Admin">
      <Link to="/admin" className="btn btn-secondary btn-small">Overview</Link>
      <Link to="/admin/products" className="btn btn-secondary btn-small">Products</Link>
      <Link to="/admin/orders" className="btn btn-secondary btn-small">Orders</Link>
      <Link to="/admin/users" className="btn btn-secondary btn-small">Users</Link>
      <Link to="/admin/add-product" className="btn btn-small">Add product</Link>
    </nav>
  );
}

export default AdminNav;
