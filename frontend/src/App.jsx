// The list of pages: which component shows for which URL.
import { useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthContext } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Shop from './pages/Shop';
import Clubs from './pages/Clubs';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Register from './pages/Register';
import MyOrders from './pages/MyOrders';
import OrderSuccess from './pages/OrderSuccess';
import About from './pages/About';
import Disclaimer from './pages/Disclaimer';
import ReturnPolicy from './pages/ReturnPolicy';
import AdminDashboard from './admin/AdminDashboard';
import AdminProducts from './admin/AdminProducts';
import AddProduct from './admin/AddProduct';
import EditProduct from './admin/EditProduct';
import AdminOrders from './admin/AdminOrders';
import AdminUsers from './admin/AdminUsers';

// Shows the page only to logged-in users. Everyone else is sent to the login page,
// which sends them back here after they log in (it reads `from`).
function LoggedInOnly({ children }) {
  const { user } = useContext(AuthContext);
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} />;
  }
  return children;
}

// Shows the page only to admins. Everyone else is sent to the home page.
// (This only hides the page. The real protection is on the server: every admin API checks the role.)
function AdminOnly({ children }) {
  const { user } = useContext(AuthContext);
  if (!user || user.role !== 'admin') {
    return <Navigate to="/" />;
  }
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Navbar />
      {import.meta.env.VITE_CATALOG_ONLY && (
        <p style={{ textAlign: 'center', padding: '8px', background: '#fff0cc', color: '#412c08' }}>
          PEC Merchant Store preview · Browse the collection and try the cart. Orders are closed.
        </p>
      )}
      <main className="main-content">
        <Routes>
          {/* Pages anyone can see */}
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/clubs" element={<Clubs />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/login" element={import.meta.env.VITE_CATALOG_ONLY ? <Navigate to="/shop" replace /> : <Login />} />
          <Route path="/register" element={import.meta.env.VITE_CATALOG_ONLY ? <Navigate to="/shop" replace /> : <Register />} />
          <Route path="/about" element={<About />} />
          <Route path="/disclaimer" element={<Disclaimer />} />
          <Route path="/return" element={<ReturnPolicy />} />

          {/* Pages for logged-in students */}
          <Route path="/checkout" element={<LoggedInOnly><Checkout /></LoggedInOnly>} />
          <Route path="/my-orders" element={<LoggedInOnly><MyOrders /></LoggedInOnly>} />
          <Route path="/order-success" element={<LoggedInOnly><OrderSuccess /></LoggedInOnly>} />

          {/* Pages for admins */}
          <Route path="/admin" element={<AdminOnly><AdminDashboard /></AdminOnly>} />
          <Route path="/admin/products" element={<AdminOnly><AdminProducts /></AdminOnly>} />
          <Route path="/admin/add-product" element={<AdminOnly><AddProduct /></AdminOnly>} />
          <Route path="/admin/edit-product/:id" element={<AdminOnly><EditProduct /></AdminOnly>} />
          <Route path="/admin/orders" element={<AdminOnly><AdminOrders /></AdminOnly>} />
          <Route path="/admin/users" element={<AdminOnly><AdminUsers /></AdminOnly>} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  );
}

export default App;
