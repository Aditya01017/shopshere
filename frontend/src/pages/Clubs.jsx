// Every club that sells something, with a photo of one of its products.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clubColor } from '../utils/clubColors';
import { api } from '../api';
import '../styles/product.css';

function Clubs() {
  const [clubs, setClubs] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadData() {
      try {
        setClubs(await api('/clubs'));
        setProducts(await api('/products'));
      } catch (err) {
        setError(err.message);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  // Only clubs with at least one product (the server counts them for us).
  const clubsWithMerch = clubs.filter((club) => club.productCount > 0);

  return (
    <>
      <h1 className="page-title">Clubs</h1>
      <p className="page-lede">
        Every item here is designed and sold by a PEC club, society or fest team. Pick one to see its merch.
      </p>

      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {loading && <p className="muted">Loading clubs…</p>}

      <div className="club-card-grid">
        {clubsWithMerch.map((club) => {
          // The photo of the club's first product.
          const firstProduct = products.find((product) => product.clubId === club.id);
          return (
            <Link
              key={club.id}
              to={`/shop?club=${club.id}`}
              className="club-card"
              style={{ '--club-ink': clubColor(club.name).ink }}
            >
              {firstProduct && <img src={firstProduct.imageUrl} alt="" loading="lazy" />}
              <div>
                <h2>{club.name}</h2>
                <p>{club.description}</p>
                <span className="club-card-count">
                  {club.productCount === 1 ? '1 item' : `${club.productCount} items`}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}

export default Clubs;
