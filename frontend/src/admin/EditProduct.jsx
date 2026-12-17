import { useContext, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import AdminNav from '../components/AdminNav';
import ProductForm from './ProductForm';
import { api } from '../api';

function EditProduct() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [startValues, setStartValues] = useState(null);
  const [error, setError] = useState('');

  // Load the product, and turn it into the values the form boxes show.
  useEffect(() => {
    async function loadProduct() {
      try {
        const product = await api(`/products/${id}`);
        const stockBySize = {};
        for (const s of product.sizes) {
          stockBySize[s.size] = String(s.stock);
        }
        setStartValues({
          clubId: String(product.clubId),
          name: product.name,
          description: product.description,
          price: String(product.price),
          category: product.category,
          stockBySize: stockBySize,
        });
      } catch (err) {
        setError(err.message);
      }
    }
    loadProduct();
  }, [id]);

  async function saveProduct(formData) {
    await api(`/products/${id}`, { method: 'PUT', token: user.token, formData });
    navigate('/admin/products');
  }

  return (
    <>
      <div className="admin-header">
        <h1 className="page-title">Edit product</h1>
      </div>
      <AdminNav />
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {/* Wait until the product has loaded, so the form starts with its values filled in. */}
      {startValues && (
        <ProductForm startValues={startValues} photoRequired={false} buttonText="Save changes" onSave={saveProduct} />
      )}
    </>
  );
}

export default EditProduct;
