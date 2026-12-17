import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import AdminNav from '../components/AdminNav';
import ProductForm from './ProductForm';
import { api } from '../api';

const EMPTY_PRODUCT = { clubId: '', name: '', description: '', price: '', category: '', stockBySize: {} };

function AddProduct() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  async function saveProduct(formData) {
    const product = await api('/products', { method: 'POST', token: user.token, formData });
    navigate(`/product/${product.id}`); // show the new product's page
  }

  return (
    <>
      <div className="admin-header">
        <h1 className="page-title">Add a product</h1>
      </div>
      <AdminNav />
      <ProductForm startValues={EMPTY_PRODUCT} photoRequired={true} buttonText="Publish product" onSave={saveProduct} />
    </>
  );
}

export default AddProduct;
