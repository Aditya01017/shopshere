import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { clubColor } from '../utils/clubColors';
import { api } from '../api';
import '../styles/product.css';

// The category tiles: a name, where it links to, and a photo from /public/products.
const CATEGORIES = [
  { name: 'Hoodies', to: '/shop?category=Hoodies', photo: '/products/acm-2027-hoodie-1.jpg' },
  { name: 'T-Shirts', to: '/shop?category=T-Shirts', photo: '/products/techno-busters-tee-1.jpg' },
  { name: 'Sweatshirts & jackets', to: '/shop?category=Sweatshirts,Jackets', photo: '/products/pec-varsity-jacket-1.jpg' },
  { name: 'Accessories', to: '/shop?category=Accessories', photo: '/products/munsoc-saasc-tote-1.jpg' },
];

function Home() {
  const [products, setProducts] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load the products and clubs once, when the page opens.
  useEffect(() => {
    async function loadData() {
      try {
        setProducts(await api('/products'));
        setClubs(await api('/clubs'));
      } catch (err) {
        setError(err.message);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const latestProducts = products.slice(0, 8); // the API sends newest first
  const clubsWithMerch = clubs.filter((club) => club.productCount > 0);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="hero-kicker">PECFEST &rsquo;25 collection</p>
          <h1>Wear your club.</h1>
          <p>
            Hoodies, tees and fest merch from {clubsWithMerch.length || 'the'} PEC clubs and teams, in one shop.
            {import.meta.env.VITE_CATALOG_ONLY
              ? 'Find your club, choose a size and add your picks to the cart.'
              : 'Pick your size, pay securely, and track your order from your account.'}
          </p>
          <div className="hero-actions">
            <Link to="/shop" className="btn">Shop the collection</Link>
            <Link to="/clubs" className="btn btn-secondary">Browse clubs</Link>
          </div>
        </div>
        <div className="hero-photos">
          <img src="/products/pecfest-crescent-mirage-hoodie-1.jpg" alt="PECFEST '25 Crescent Mirage Hoodie, back print" className="hero-main" />
          <img src="/products/sae-racing-tee-1.jpg" alt="" className="hero-small" />
          <img src="/products/cdgc-tumbler-1.jpg" alt="" className="hero-small" />
        </div>
      </section>

      {!import.meta.env.VITE_CATALOG_ONLY && (
        <ul className="perks" aria-label="How the demo works">
          <li><strong>Sizes S to XXL</strong> Check stock for each size.</li>
          <li><strong>Test checkout</strong> Try a Razorpay test payment.</li>
          <li><strong>Order tracking</strong> Follow each order in your account.</li>
        </ul>
      )}

      <div className="section-head">
        <h2>Shop by category</h2>
      </div>
      <div className="category-grid">
        {CATEGORIES.map((category) => (
          <Link key={category.name} to={category.to} className="category-tile">
            <img src={category.photo} alt="" loading="lazy" />
            <span>{category.name}</span>
          </Link>
        ))}
      </div>

      {error && <p role="alert" className="notice notice-error">{error}</p>}

      <div className="section-head">
        <h2>Latest drops</h2>
        <Link to="/shop" className="text-link">See all {products.length} items</Link>
      </div>
      {loading && <p className="muted">Loading merch…</p>}
      <div className="product-grid">
        {latestProducts.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>

      {clubsWithMerch.length > 0 && (
        <>
          <div className="section-head" id="clubs">
            <h2>Shop by club</h2>
            <Link to="/clubs" className="text-link">All clubs</Link>
          </div>
          <div className="club-grid">
            {clubsWithMerch.map((club) => (
              <Link
                key={club.id}
                to={`/shop?club=${club.id}`}
                className="club-tile"
                style={{ '--club-ink': clubColor(club.name).ink, '--club-tint': clubColor(club.name).tint }}
              >
                <span className="club-swatch" />
                <span>
                  {club.name}
                  <small>{club.productCount === 1 ? '1 item' : `${club.productCount} items`}</small>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}

export default Home;
