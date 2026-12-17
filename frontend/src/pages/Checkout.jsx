// Checkout: the student enters a delivery address and pays with Razorpay.
//
// The 3 steps (the server side is in backend/controllers/paymentController.js and orderController.js):
//   1. POST /api/payment/order  -> the server prices the cart itself and creates a Razorpay order
//   2. Open the Razorpay window -> the student pays; Razorpay gives us a payment id and a signature
//   3. POST /api/orders         -> the server checks the payment is real, then saves the order
import { useContext, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { clearCart } from '../redux/cartSlice';
import { formatPrice } from '../utils/format';
import { api } from '../api';
import '../styles/cart.css';

function Checkout() {
  const { user } = useContext(AuthContext);
  const cartItems = useSelector((state) => state.cart.cartItems);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('Chandigarh');
  const [postalCode, setPostalCode] = useState('160012');
  const [country, setCountry] = useState('India');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  // Only the checkout page needs the payment provider. The public catalog never loads it.
  useEffect(() => {
    if (window.Razorpay) return;
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    document.head.appendChild(script);
    return () => script.remove();
  }, []);

  let total = 0;
  for (const item of cartItems) {
    total = total + item.price * item.qty;
  }

  // Step 3: runs after Razorpay says the payment went through.
  async function saveOrder(razorpayResponse) {
    try {
      const order = await api('/orders', {
        method: 'POST',
        token: user.token,
        body: {
          razorpay_order_id: razorpayResponse.razorpay_order_id,
          razorpay_payment_id: razorpayResponse.razorpay_payment_id,
          razorpay_signature: razorpayResponse.razorpay_signature,
          address: { fullName, street, city, postalCode, country },
        },
      });
      dispatch(clearCart());
      navigate('/order-success', { state: { orderId: order.id } });
    } catch (err) {
      setError(`${err.message} Your payment reference is ${razorpayResponse.razorpay_payment_id}.`);
    }
    setPaying(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!window.Razorpay) {
      setError('The payment window is unavailable. Check your connection and try again.');
      return;
    }
    setError('');
    setPaying(true);

    // Step 1: send only WHAT is in the cart (ids, sizes, quantities). The server decides the price.
    const items = [];
    for (const item of cartItems) {
      items.push({ productId: item.productId, size: item.size, qty: item.qty });
    }

    let payment;
    try {
      payment = await api('/payment/order', { method: 'POST', token: user.token, body: { items } });
    } catch (err) {
      setError(err.message);
      setPaying(false);
      return;
    }

    // Step 2: open the Razorpay window.
    const razorpayWindow = new window.Razorpay({
      key: payment.keyId,
      order_id: payment.razorpayOrderId,
      amount: payment.amountPaise,
      currency: 'INR',
      name: 'PEC Merch',
      description: 'PEC club merchandise',
      prefill: { name: fullName, email: user.email },
      theme: { color: '#2D47A6' },
      handler: saveOrder, // Razorpay calls this when the payment succeeds
      modal: {
        ondismiss: () => setPaying(false), // the student closed the window without paying
      },
    });
    razorpayWindow.on('payment.failed', (response) => {
      setError(response.error.description || 'The payment failed. Please try again.');
      setPaying(false);
    });
    razorpayWindow.open();
  }

  if (cartItems.length === 0) {
    return (
      <>
        <h1 className="page-title">Checkout</h1>
        <div className="empty-state">
          <p>Your cart is empty, so there is nothing to pay for.</p>
          <Link to="/shop" className="btn">Browse the shop</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">Checkout</h1>
      <p className="page-lede">Tell us where to deliver, then pay in the Razorpay window.</p>
      <div className="cart-layout">
        <form id="checkout-form" onSubmit={handleSubmit} className="panel checkout-form">
          <h2>Delivery details</h2>
          {error && <div role="alert" className="notice notice-error">{error}</div>}
          <label className="field">
            Full name
            <input className="input" required maxLength={150} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </label>
          <label className="field">
            Hostel and room number, or street address
            <input className="input" required maxLength={150} autoComplete="street-address" value={street} onChange={(e) => setStreet(e.target.value)} />
          </label>
          <div className="form-row">
            <label className="field">
              City
              <input className="input" required maxLength={150} autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} />
            </label>
            <label className="field">
              PIN code
              <input className="input" required maxLength={150} inputMode="numeric" autoComplete="postal-code" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
            </label>
          </div>
          <label className="field">
            Country
            <input className="input" required maxLength={150} autoComplete="country-name" value={country} onChange={(e) => setCountry(e.target.value)} />
          </label>
        </form>

        <aside className="panel summary">
          <h2>Your order</h2>
          {cartItems.map((item) => (
            <div key={`${item.productId}-${item.size}`} className="summary-line">
              <img src={item.imageUrl} alt="" />
              <span>{item.name}<small>Size {item.size}, qty {item.qty}</small></span>
              <span>{formatPrice(item.price * item.qty)}</span>
            </div>
          ))}
          <div className="summary-row total"><span>Total to pay</span><span>{formatPrice(total)}</span></div>
          <button type="submit" form="checkout-form" className="btn btn-block" disabled={paying}>
            {paying ? 'Opening secure payment…' : `Pay ${formatPrice(total)}`}
          </button>
          <p className="test-card">
            Test mode: no real money moves. In the Razorpay window, pay with UPI ID <strong>success@razorpay</strong> or one of
            Razorpay&apos;s <a className="text-link" href="https://razorpay.com/docs/payments/payments/test-card-details/" target="_blank" rel="noreferrer">test cards</a>.
          </p>
        </aside>
      </div>
    </>
  );
}

export default Checkout;
