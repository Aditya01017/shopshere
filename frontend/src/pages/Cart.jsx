import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { removeFromCart, setQuantity, MAX_QTY_PER_LINE } from '../redux/cartSlice';
import { formatPrice } from '../utils/format';
import '../styles/cart.css';

function Cart() {
  const cartItems = useSelector((state) => state.cart.cartItems);
  const dispatch = useDispatch();

  let itemCount = 0;
  let total = 0;
  for (const item of cartItems) {
    itemCount = itemCount + item.qty;
    total = total + item.price * item.qty;
  }

  if (cartItems.length === 0) {
    return (
      <>
        <h1 className="page-title">Your cart</h1>
        <div className="empty-state">
          <p>Your cart is empty. Club merch is one click away.</p>
          <Link to="/shop" className="btn">Browse the shop</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">Your cart</h1>
      <p className="page-lede">{itemCount} {itemCount === 1 ? 'item' : 'items'}. Your cart is saved in this browser.</p>
      <div className="cart-layout">
        <div className="cart-items">
          {cartItems.map((item) => (
            <div key={`${item.productId}-${item.size}`} className="cart-item">
              <img src={item.imageUrl} alt="" className="cart-item-image" />
              <div className="cart-item-details">
                <h3><Link to={`/product/${item.productId}`}>{item.name}</Link></h3>
                <p>Size {item.size}, {item.clubName}</p>
                <p>{formatPrice(item.price)} each</p>
              </div>
              <div className="cart-item-actions">
                <span className="line-total">{formatPrice(item.price * item.qty)}</span>
                <div className="qty-controls" role="group" aria-label={`Quantity of ${item.name}`}>
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={item.qty <= 1}
                    onClick={() => dispatch(setQuantity({ productId: item.productId, size: item.size, qty: item.qty - 1 }))}
                  >
                    −
                  </button>
                  <span>{item.qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={item.qty >= MAX_QTY_PER_LINE}
                    onClick={() => dispatch(setQuantity({ productId: item.productId, size: item.size, qty: item.qty + 1 }))}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => dispatch(removeFromCart({ productId: item.productId, size: item.size }))}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="panel summary">
          <h2>Order summary</h2>
          <div className="summary-row"><span>Items ({itemCount})</span><span>{formatPrice(total)}</span></div>
          <div className="summary-row"><span>Delivery</span><span>Free on campus</span></div>
          <div className="summary-row total"><span>Total</span><span>{formatPrice(total)}</span></div>
          {import.meta.env.VITE_CATALOG_ONLY ? <p>Checkout is disabled in this preview.</p> : <Link to="/checkout" className="btn btn-block">Go to checkout</Link>}
          {!import.meta.env.VITE_CATALOG_ONLY && <p className="summary-note">Stock is checked again when you place your order.</p>}
        </aside>
      </div>
    </>
  );
}

export default Cart;
