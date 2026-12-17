import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { addToCart, MAX_QTY_PER_LINE } from '../redux/cartSlice';
import { clubColor } from '../utils/clubColors';
import { formatPrice } from '../utils/format';
import { api } from '../api';
import '../styles/product.css';

const LOW_STOCK = 5; // show "Only 3 left" when stock is this low

function ProductDetail() {
  const { id } = useParams(); // the :id part of /product/:id
  const [product, setProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [photoIndex, setPhotoIndex] = useState(0); // which photo of the gallery is shown big
  const [loading, setLoading] = useState(true);
  const [justAdded, setJustAdded] = useState(false);
  const cartItems = useSelector((state) => state.cart.cartItems);
  const dispatch = useDispatch();

  useEffect(() => {
    async function loadProduct() {
      try {
        const data = await api(`/products/${id}`);
        setProduct(data);
        setPhotoIndex(0);
        // Pre-select the first size that is in stock.
        const firstInStock = data.sizes.find((s) => s.stock > 0);
        if (firstInStock) {
          setSelectedSize(firstInStock.size);
        }
      } catch {
        setProduct(null); // shows the "does not exist" message below
      }
      setLoading(false);
    }
    loadProduct();
  }, [id]);

  if (loading) {
    return <p className="muted">Loading product…</p>;
  }
  if (!product) {
    return (
      <div className="empty-state">
        <p>This product does not exist or has been removed.</p>
        <Link to="/shop" className="btn btn-secondary">Back to the shop</Link>
      </div>
    );
  }

  // The size the student picked, e.g. { size: 'M', stock: 12 }
  const size = product.sizes.find((s) => s.size === selectedSize);

  // How many of this product in this size are already in the cart.
  let qtyInCart = 0;
  for (const line of cartItems) {
    if (line.productId === product.id && line.size === selectedSize) {
      qtyInCart = line.qty;
    }
  }

  // You can add one more if a size is chosen, there's stock left, and the cart limit isn't reached.
  const canAdd = size && qtyInCart < size.stock && qtyInCart < MAX_QTY_PER_LINE;

  let stockText = 'Choose a size';
  let stockClass = 'out-of-stock';
  if (size && size.stock === 0) {
    stockText = `Sold out in ${size.size}`;
  } else if (size && size.stock <= LOW_STOCK) {
    stockText = `Only ${size.stock} left in ${size.size}`;
    stockClass = 'low-stock';
  } else if (size) {
    stockText = `In stock in ${size.size}`;
    stockClass = 'in-stock';
  }

  let buttonText = 'Add to cart';
  if (!size || size.stock === 0) {
    buttonText = 'Sold out';
  } else if (!canAdd) {
    buttonText = 'Maximum in cart';
  }

  function handleAddToCart() {
    dispatch(addToCart({
      productId: product.id,
      name: product.name,
      size: selectedSize,
      clubName: product.clubName,
      price: product.price, // only for showing the cart; the server works out the real price
      imageUrl: product.imageUrl,
    }));
    setJustAdded(true);
  }

  const colour = clubColor(product.clubName);
  const photos = product.images || [product.imageUrl];

  return (
    <div style={{ '--club-ink': colour.ink, '--club-tint': colour.tint }}>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/shop">Shop</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/shop?club=${product.clubId}`}>{product.clubName}</Link>
        <span aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>

      <div className="product-detail">
        <div className="gallery">
          <div className="detail-media">
            <img src={photos[photoIndex]} alt={`${product.name}, photo ${photoIndex + 1} of ${photos.length}`} />
          </div>
          {photos.length > 1 && (
            <div className="gallery-thumbs" role="group" aria-label="Product photos">
              {photos.map((photo, index) => (
                <button
                  key={photo}
                  type="button"
                  aria-label={`Show photo ${index + 1}`}
                  aria-pressed={index === photoIndex}
                  onClick={() => setPhotoIndex(index)}
                >
                  <img src={photo} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-info">
          <p className="product-club">{product.clubName}</p>
          <h1>{product.name}</h1>
          <p className="detail-price">
            {formatPrice(product.price)} <span className="muted">incl. of all taxes</span>
          </p>
          <p className="detail-description">{product.description}</p>

          <div className="size-label">
            <span id="size-heading">Size</span>
            {size && <span className="muted">Selected: {size.size}</span>}
          </div>
          <div className="size-grid" role="group" aria-labelledby="size-heading">
            {product.sizes.map((s) => (
              <button
                key={s.size}
                type="button"
                className="size-option"
                disabled={s.stock === 0}
                aria-pressed={s.size === selectedSize}
                onClick={() => { setSelectedSize(s.size); setJustAdded(false); }}
              >
                {s.size}
              </button>
            ))}
          </div>
          <p className={`stock-line ${stockClass}`}>{stockText}</p>

          <button type="button" onClick={handleAddToCart} disabled={!canAdd} className="btn btn-block">
            {buttonText}
          </button>
          {justAdded && (
            <p role="status" className="notice notice-success added-notice">
              Size {selectedSize} is in your cart ({qtyInCart} in total). <Link to="/cart" className="text-link">View cart</Link>
            </p>
          )}

          {/* <details> is a built-in HTML drop-down: no JavaScript needed to open and close it. */}
          <div className="detail-more">
            <details open>
              <summary>Details</summary>
              <dl className="detail-facts">
                <div><dt>Sold by</dt><dd>{product.clubName}</dd></div>
                <div><dt>Category</dt><dd>{product.category}</dd></div>
                <div><dt>Payment</dt><dd>Razorpay test mode. No real money is charged.</dd></div>
              </dl>
            </details>
            <details>
              <summary>Size and fit</summary>
              <p>Regular fit. If you are between two sizes, take the larger one for a relaxed look.</p>
            </details>
            <details>
              <summary>Delivery and exchanges</summary>
              <p>
                Ships from the club once the order is marked Shipped. Exchange for another size within 7 days
                of delivery. <Link to="/return" className="text-link">Read the return policy</Link>
              </p>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductDetail;
