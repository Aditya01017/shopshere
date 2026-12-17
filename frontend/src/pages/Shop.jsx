import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { clubColor } from '../utils/clubColors';
import { api } from '../api';
import '../styles/product.css';

// The order the category buttons appear in.
const CATEGORY_ORDER = ['Hoodies', 'T-Shirts', 'Sweatshirts', 'Jackets', 'Accessories'];

function Shop() {
  // Every filter is kept in the URL (/shop?club=3&category=Hoodies&q=acm),
  // so a filtered page can be bookmarked or shared, and the navbar menu can link to it.
  const [searchParams, setSearchParams] = useSearchParams();
  const clubId = searchParams.get('club') || '';
  const category = searchParams.get('category') || ''; // can be a list: "Sweatshirts,Jackets"
  const search = searchParams.get('q') || '';
  const sort = searchParams.get('sort') || 'newest';

  const [products, setProducts] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load the clubs once.
  useEffect(() => {
    api('/clubs').then(setClubs).catch((err) => setError(err.message));
  }, []);

  // Load the products again every time the chosen club changes. The server does the club filtering.
  useEffect(() => {
    async function loadProducts() {
      setLoading(true);
      setError('');
      try {
        if (clubId) {
          setProducts(await api(`/products?club=${clubId}`));
        } else {
          setProducts(await api('/products'));
        }
      } catch (err) {
        setError(err.message);
      }
      setLoading(false);
    }
    loadProducts();
  }, [clubId]);

  // Change one filter in the URL and keep the others. An empty value removes it.
  function setFilter(name, value) {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(name, value);
    } else {
      params.delete(name);
    }
    setSearchParams(params, { replace: name === 'q' }); // typing should not fill the Back history
  }

  // Category, search and sort are done right here in the browser, on the loaded products.
  const chosenCategories = category ? category.split(',') : [];
  const searchText = search.trim().toLowerCase();
  const shownProducts = products.filter((product) => {
    if (chosenCategories.length > 0 && !chosenCategories.includes(product.category)) {
      return false;
    }
    const text = `${product.name} ${product.clubName} ${product.category}`.toLowerCase();
    return text.includes(searchText);
  });
  if (sort === 'price-low') {
    shownProducts.sort((a, b) => a.price - b.price);
  } else if (sort === 'price-high') {
    shownProducts.sort((a, b) => b.price - a.price);
  }

  // Only clubs that sell something get a filter button.
  const clubsWithMerch = clubs.filter((club) => club.productCount > 0);
  const activeClub = clubs.find((club) => String(club.id) === clubId);

  let title = 'Shop all';
  if (activeClub) {
    title = activeClub.name;
  } else if (category) {
    title = chosenCategories.join(' & ');
  }

  return (
    <>
      <h1 className="page-title">{title}</h1>
      <p className="page-lede">
        {activeClub ? activeClub.description : 'Every item is designed and sold by a PEC club or fest team.'}
      </p>

      <div className="shop-toolbar">
        <div className="chip-row" role="group" aria-label="Filter by category">
          <button type="button" className="chip" aria-pressed={category === ''} onClick={() => setFilter('category', '')}>
            All items
          </button>
          {CATEGORY_ORDER.map((name) => (
            <button key={name} type="button" className="chip" aria-pressed={category === name} onClick={() => setFilter('category', name)}>
              {name}
            </button>
          ))}
        </div>

        <div className="chip-row" role="group" aria-label="Filter by club">
          <button type="button" className="chip chip-small" aria-pressed={clubId === ''} onClick={() => setFilter('club', '')}>
            All clubs
          </button>
          {clubsWithMerch.map((club) => (
            <button
              key={club.id}
              type="button"
              className="chip chip-small"
              aria-pressed={clubId === String(club.id)}
              onClick={() => setFilter('club', String(club.id))}
              style={{ '--club-ink': clubColor(club.name).ink }}
            >
              <span className="dot" />
              {club.name}
            </button>
          ))}
        </div>

        <div className="search-row">
          <input
            type="search"
            className="input"
            placeholder="Search by name, club or category"
            aria-label="Search merchandise"
            value={search}
            onChange={(e) => setFilter('q', e.target.value)}
          />
          <div className="sort-row">
            {!loading && <p className="result-count">{shownProducts.length === 1 ? '1 item' : `${shownProducts.length} items`}</p>}
            <label className="sort-label">
              Sort
              <select className="input" value={sort} onChange={(e) => setFilter('sort', e.target.value === 'newest' ? '' : e.target.value)}>
                <option value="newest">Newest</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {loading && <p className="muted">Loading merch…</p>}

      {!loading && shownProducts.length === 0 && (
        <div className="empty-state">
          <p>Nothing matches these filters yet.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setSearchParams({})}>
            Show all items
          </button>
        </div>
      )}

      <div className="product-grid">
        {shownProducts.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </>
  );
}

export default Shop;
