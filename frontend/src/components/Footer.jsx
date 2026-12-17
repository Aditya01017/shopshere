import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-about">
          <p className="site-footer-brand">PEC Merch</p>
          <p className="muted">
            Official-style merch from the clubs, societies and fest teams of Punjab Engineering College, Chandigarh.
          </p>
        </div>

        <nav aria-label="Shop links" className="footer-column">
          <h2>Shop</h2>
          <Link to="/shop">Shop all</Link>
          <Link to="/shop?category=Hoodies">Hoodies</Link>
          <Link to="/shop?category=T-Shirts">T-Shirts</Link>
          <Link to="/shop?category=Accessories">Accessories</Link>
          <Link to="/clubs">Clubs</Link>
        </nav>

        <nav aria-label="Help links" className="footer-column">
          <h2>Help</h2>
          {!import.meta.env.VITE_CATALOG_ONLY && <Link to="/my-orders">Track my order</Link>}
          <Link to="/return">Returns and exchanges</Link>
          <Link to="/cart">Cart</Link>
        </nav>

        <nav aria-label="About links" className="footer-column">
          <h2>About</h2>
          <Link to="/about">About this project</Link>
          <Link to="/disclaimer">Disclaimer</Link>
        </nav>
      </div>
      <p className="site-footer-note">
        © {new Date().getFullYear()} Aditya Jain. A portfolio project, not affiliated with Punjab Engineering College or its clubs.
      </p>
    </footer>
  );
}

export default Footer;
