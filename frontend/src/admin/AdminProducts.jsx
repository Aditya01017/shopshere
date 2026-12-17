import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import AdminNav from '../components/AdminNav';
import { formatPrice } from '../utils/format';
import { api } from '../api';
import '../styles/admin.css';

function AdminProducts() {
  const { user } = useContext(AuthContext);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/products').then(setProducts).catch((err) => setError(err.message));
  }, []);

  async function handleDelete(product) {
    if (!window.confirm(`Delete ${product.name}? This cannot be undone.`)) {
      return;
    }
    setError('');
    try {
      await api(`/products/${product.id}`, { method: 'DELETE', token: user.token });
      // Remove it from the table without loading the whole list again.
      setProducts(products.filter((p) => p.id !== product.id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="admin-header">
        <h1 className="page-title">Products</h1>
      </div>
      <AdminNav />
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Club</th>
              <th className="num">Price</th>
              <th>Stock by size</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td>
                  <span className="table-product">
                    <img src={product.imageUrl} alt="" />
                    <span>{product.name}<br /><small className="muted">#{product.id}, {product.category}</small></span>
                  </span>
                </td>
                <td>{product.clubName}</td>
                <td className="num">{formatPrice(product.price)}</td>
                <td>{product.sizes.map((s) => `${s.size}: ${s.stock}`).join(', ')}</td>
                <td>
                  <span className="actions">
                    <Link to={`/admin/edit-product/${product.id}`} className="btn btn-secondary btn-small">Edit</Link>
                    <button type="button" onClick={() => handleDelete(product)} className="btn btn-danger btn-small">Delete</button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default AdminProducts;
