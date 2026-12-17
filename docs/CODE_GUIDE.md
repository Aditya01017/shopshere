# A beginner's guide to the code

This guide shows where everything lives and follows one click through the whole app.
Read it with the code open next to it.

## The two halves

```
Browser (React app, port 3000)  --- fetch("/api/...") --->  Backend (Express API, port 5050)  --- SQL --->  PostgreSQL
        frontend/                                                    backend/                                 tables in schema.sql
```

The React app never talks to the database. It asks the backend, and the backend asks the database.

## Backend: where to look

| File | What it does |
| --- | --- |
| `server.js` | Starts everything. Adds security headers, reads JSON, rate limits, then hands `/api/...` requests to `routes.js`. |
| `routes.js` | **Every URL in one list.** Each line says: method, URL, who may call it, which function runs. |
| `middleware/auth.js` | `requireLogin` checks the login token. `requireAdmin` checks the role. |
| `middleware/limits.js` | Rate limits (for example, 10 login attempts per 15 minutes). |
| `middleware/upload.js` | Receives the product photo from the admin form. |
| `controllers/*.js` | The real work. One file per area: auth, clubs, products, payment, orders, analytics. |
| `db.js` | `query()` runs one SQL statement. `withTransaction()` runs several as one all-or-nothing unit. |
| `schema.sql` | The tables. It runs every time the server starts (it only creates what is missing). |
| `seed.js` | Adds the admin account, the clubs and sample products. |
| `utils/` | Small helpers: reading input, uploading images, sending email. |

Every controller function has the same shape:

```js
// GET /api/products/:id
async function getProduct(req, res) {
  const id = toId(req.params.id);            // 1. read and check the input
  if (!id) {
    return res.status(400).json({ message: 'Invalid product id.' });
  }
  const product = await findProduct(id);     // 2. ask the database
  if (!product) {
    return res.status(404).json({ message: 'Product not found.' });
  }
  res.json(product);                         // 3. send the answer
}
```

If something unexpected goes wrong (the database is down, for example), the function throws, and
the error handler at the bottom of `server.js` answers with a 500 error. That is why most controllers
have no `try/catch`. They only catch errors they want to explain, like "this email already exists".

## Frontend: where to look

| File | What it does |
| --- | --- |
| `src/index.jsx` | Puts the app on the page inside the Redux store (cart) and the login context. |
| `src/App.jsx` | **Every page in one list:** which component shows for which URL, and which pages need a login or the admin role. |
| `src/api.js` | One `api()` function for every request to the backend. It adds the login token and turns server errors into `Error` messages. |
| `src/context/AuthContext.jsx` | Remembers who is logged in (saved in localStorage so a refresh keeps you logged in). |
| `src/redux/cartSlice.js` | The cart: add, change quantity, remove, clear. |
| `src/redux/store.js` | Creates the store and saves the cart to localStorage after every change. |
| `src/pages/` | One file per page a student sees. |
| `src/admin/` | The admin pages. `ProductForm.jsx` is shared by "Add" and "Edit". |
| `src/components/` | Pieces used on many pages: navbar, footer, product card, admin buttons. |
| `src/styles/` | Plain CSS, one file per area. |

Every page that loads data has the same shape:

```jsx
const [products, setProducts] = useState([]);   // the data
const [error, setError] = useState('');          // a message to show if loading fails

useEffect(() => {                                // runs once, when the page opens
  api('/products').then(setProducts).catch((err) => setError(err.message));
}, []);
```

## Follow one click: "Add to cart", then "Pay"

1. **Product page** (`src/pages/ProductDetail.jsx`) loads `GET /api/products/1`.
   On the server, `routes.js` sends that to `getProduct` in `controllers/productController.js`,
   which reads the product and its sizes from the database.
2. **Add to cart** dispatches `addToCart(...)` (`src/redux/cartSlice.js`). The navbar's cart count
   updates by itself because it reads the same store. `store.js` saves the cart in localStorage.
3. **Checkout** (`src/pages/Checkout.jsx`) is wrapped in `LoggedInOnly` in `App.jsx`, so you must log in first.
4. **Pay** sends only product ids, sizes and quantities to `POST /api/payment/order`.
   `startPayment` (`controllers/paymentController.js`) prices them from the database and asks Razorpay for an order.
5. The **Razorpay window** opens. After payment it calls `saveOrder` in `Checkout.jsx`, which sends the
   payment id and signature to `POST /api/orders`.
6. `placeOrder` (`controllers/orderController.js`) checks the payment, then saves the order and reduces
   the stock in one transaction. The details are in [HOW_CHECKOUT_WORKS.md](HOW_CHECKOUT_WORKS.md).
7. The browser clears the cart and opens the **Order placed** page.

## Words you will meet

| Word | Meaning |
| --- | --- |
| JWT / token | A signed note from the server saying "this is user 7". The browser sends it in the `Authorization` header. |
| bcrypt hash | A one-way scrambled password. The server can check a password against it, but can't turn it back. |
| Middleware | A function that runs before the controller and can stop the request (for example, "please log in"). |
| Transaction | Several SQL statements that are saved together or not at all. |
| Paise | 1/100 of a rupee. Prices are stored as whole paise (₹399 = 39900) so money maths is exact. |
| Variant | One size of a product. The `product_variants` table has one row per product per size. |
