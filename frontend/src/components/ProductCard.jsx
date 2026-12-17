// One product in a grid: photo, club, name and price. The whole card is a link.
// If the product has a second photo (the back, say), it fades in when you hover the card.
import { Link } from 'react-router-dom';
import { clubColor } from '../utils/clubColors';
import { formatPrice } from '../utils/format';
import '../styles/product.css';

const LOW_STOCK = 10; // show "Few left" when this few are left in all sizes together

function ProductCard({ product }) {
  const soldOut = product.totalStock === 0;
  const fewLeft = !soldOut && product.totalStock <= LOW_STOCK;
  const secondPhoto = product.images && product.images[1];

  let className = 'product-card';
  if (soldOut) {
    className = 'product-card sold-out';
  }

  return (
    // The CSS reads --club-ink to colour the club name in the club's colour.
    <Link to={`/product/${product.id}`} className={className} style={{ '--club-ink': clubColor(product.clubName).ink }}>
      <div className="product-media">
        <img src={product.imageUrl} alt={product.name} loading="lazy" />
        {secondPhoto && <img src={secondPhoto} alt="" loading="lazy" className="hover-photo" />}
        {soldOut && <span className="badge">Sold out</span>}
        {fewLeft && <span className="badge badge-warning">Few left</span>}
      </div>
      <div className="product-text">
        <p className="product-club">{product.clubName}</p>
        <h3>{product.name}</h3>
        <p className="product-price">{formatPrice(product.price)}</p>
      </div>
    </Link>
  );
}

export default ProductCard;
