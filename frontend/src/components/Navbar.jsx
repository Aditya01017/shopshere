import { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { AuthContext } from '../context/AuthContext';
import { BagIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon } from './Icons';
import '../styles/navbar.css';

// The main menu. Category links open the shop already filtered (/shop?category=Hoodies).
const MENU = [
  { label: 'Shop all', to: '/shop' },
  { label: 'Hoodies', to: '/shop?category=Hoodies' },
  { label: 'T-Shirts', to: '/shop?category=T-Shirts' },
  { label: 'Sweatshirts & jackets', to: '/shop?category=Sweatshirts,Jackets' },
  { label: 'Accessories', to: '/shop?category=Accessories' },
  { label: 'Clubs', to: '/clubs' },
];

function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const cartItems = useSelector((state) => state.cart.cartItems);
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false); // the menu on phones
  const [searchText, setSearchText] = useState('');

  // Count every item in the cart (2 hoodies + 1 mug = 3).
  let itemCount = 0;
  for (const item of cartItems) {
    itemCount = itemCount + item.qty;
  }

  // The page that is open, e.g. "/shop?category=Hoodies", to underline its menu link.
  const currentPage = location.pathname + location.search;

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleSearch(event) {
    event.preventDefault();
    const text = searchText.trim();
    navigate(text ? `/shop?q=${encodeURIComponent(text)}` : '/shop');
    setSearchText('');
    closeMenu();
  }

  function handleLogout() {
    logout();
    closeMenu();
    navigate('/login');
  }

  return (
    <>
      <p className="announcement">
        {import.meta.env.VITE_CATALOG_ONLY
          ? 'PEC Merchant Store preview · Try the cart. Accounts and checkout are disabled.'
          : 'Demo store · Payments run in Razorpay test mode and nothing ships.'}
        {' '}<Link to="/disclaimer">Read the disclaimer</Link>
      </p>

      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="icon-button menu-toggle"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>

          <Link to="/" className="brand" onClick={closeMenu}>
            <img src="/pec-merch-logo.png" alt="" />
            PEC Merch
          </Link>

          <nav id="main-menu" className={menuOpen ? 'main-menu open' : 'main-menu'} aria-label="Main">
            <ul>
              {MENU.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={currentPage === item.to ? 'menu-link active' : 'menu-link'}
                    onClick={closeMenu}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            <form className="header-search" role="search" onSubmit={handleSearch}>
              <input
                type="search"
                placeholder="Search hoodies, tees, clubs…"
                aria-label="Search the shop"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
              <button type="submit" aria-label="Search"><SearchIcon /></button>
            </form>

            {/* On phones the account links live inside this menu. */}
            <div className="menu-account">
              {user && user.role === 'admin' && <Link to="/admin" onClick={closeMenu}>Admin dashboard</Link>}
              {user && <Link to="/my-orders" onClick={closeMenu}>My orders</Link>}
              {user && <button type="button" onClick={handleLogout}>Log out</button>}
              {!import.meta.env.VITE_CATALOG_ONLY && !user && <Link to="/login" onClick={closeMenu}>Log in</Link>}
              {!import.meta.env.VITE_CATALOG_ONLY && !user && <Link to="/register" onClick={closeMenu}>Create an account</Link>}
            </div>
          </nav>

          <div className="header-actions">
            {user && user.role === 'admin' && <Link to="/admin" className="admin-pill">Admin</Link>}
            {!import.meta.env.VITE_CATALOG_ONLY && <Link to={user ? '/my-orders' : '/login'} className="icon-button account-link" title={user ? 'My orders' : 'Log in'}>
              <UserIcon />
              <span className="account-label">{user ? user.name.split(' ')[0] : 'Log in'}</span>
            </Link>}
            {user && <button type="button" className="text-button logout" onClick={handleLogout}>Log out</button>}
            <Link to="/cart" className="icon-button cart-link" aria-label={`Cart, ${itemCount} items`} onClick={closeMenu}>
              <BagIcon />
              {itemCount > 0 && <span className="cart-count">{itemCount}</span>}
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}

export default Navbar;
