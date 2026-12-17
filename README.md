# PEC Merchant Store

PEC Merch is a full-stack store where PEC clubs and fests sell their merchandise (hoodies, T-shirts, mugs) and students order it in one place. Every item belongs to a club and has its own stock for every size.

It is a portfolio project, written to be easy to read. It is not an official PEC service, the club names in the seed data are examples, and checkout runs in Razorpay test mode only.

Maintained by [Aditya Jain](https://github.com/Aditya01017) · [GitHub repository](https://github.com/Aditya01017/shopshere)

[Browse the live PEC Merchant Store catalog](https://pec-merchant-store.vercel.app) · Try the club filters, size picker and cart. Accounts, test checkout and admin tools run locally.

**New to the code?** Start with [docs/CODE_GUIDE.md](docs/CODE_GUIDE.md), then [docs/HOW_CHECKOUT_WORKS.md](docs/HOW_CHECKOUT_WORKS.md).

## What it does

- **Students:** browse merchandise by club, pick a size, keep a cart that survives a refresh, pay with Razorpay in test mode, and see their orders.
- **Admin:** add clubs, add and edit merchandise with a photo and stock per size, move orders from Pending to Shipped to Delivered, and see revenue and sales per club.
- **Checkout:** the API prices the cart and verifies the test payment. PostgreSQL rejects stock deductions that would leave a negative balance.

**Demo limitation.** Two students can pay for the last unit before either order is saved. Only one order can succeed. The demo has no automatic refund or reconciliation for the other payment. Keep Razorpay in test mode.

## Architecture

```mermaid
flowchart TD
  UI[React storefront and admin] -->|Cart and address| API[Express API]
  UI -->|Test checkout| R[Razorpay]
  API -->|Create order and verify payment| R
  API -->|Prices and payment attempts| DB[(PostgreSQL)]
  API -->|Stock and order transaction| DB
  API -->|Product images| C[Cloudinary]
```

The browser sends product IDs, sizes and quantities. The API looks up prices in paise and stores a snapshot of the cart. Payment verification happens before the database transaction. A rollback restores stock but cannot reverse an external payment.

Run `cd backend && node --test test/payment.test.js` to check payment verification without a network request.

### Container deployment

Build with `docker build -t pec-store .` at the repository root. Use a dedicated PostgreSQL database and supply the settings in `backend/.env.example` at runtime. Set `FRONTEND_URL` to the public HTTPS origin and use only test keys. Run `node seed.js` once in the container against an empty demo database. The service listens on `PORT` (default 5000). Check `/api/clubs` and `/api/products` for seeded data before sharing the URL.

## Run it in 5 minutes

You need [Node.js](https://nodejs.org) 20.19 or newer and [PostgreSQL](https://www.postgresql.org/download/) 14 or newer.

1. Create an empty database:

   ```bash
   createdb pec_merch
   ```

2. Copy the settings file, then open `backend/.env` and fill it in (every line has a comment):

   ```bash
   cp backend/.env.example backend/.env
   ```

3. Install everything (root, backend and frontend):

   ```bash
   npm run setup
   ```

4. Add the admin account, the clubs and sample products:

   ```bash
   npm run seed
   ```

5. Start the API and the React app together:

   ```bash
   npm run dev
   ```

Open http://localhost:3000. Log in as `admin@pecmerch.example` with the `SEED_ADMIN_PASSWORD` you chose to see the admin pages.

To try each API by hand, open [`backend/requests.http`](backend/requests.http) in VS Code with the REST Client extension.

## Folders

```
backend/
  server.js          starts the API
  routes.js          every API URL in one list
  controllers/       what each URL does (auth, clubs, products, payment, orders, analytics)
  middleware/        login checks, rate limits, image upload
  db.js              query() and withTransaction()
  schema.sql         the tables
  seed.js            sample data
frontend/src/
  App.jsx            every page in one list
  api.js             one helper for every request to the API
  pages/             the store pages
  admin/             the admin pages
  redux/             the cart
  context/           the logged-in user
docs/                guides for reading the code
```

## Stack and why

| Part | Choice | Reason |
| --- | --- | --- |
| Frontend | React with React Router | Component-based pages and client-side routing |
| Cart state | Redux Toolkit, saved to localStorage | The navbar, cart page and checkout all read the cart; it survives a refresh |
| Login state | React Context | Only the logged-in user is shared; a store would be more than it needs |
| API | Node.js and Express | One language across the stack; small REST API |
| Database | PostgreSQL (plain SQL with `pg`) | Orders, products, sizes and clubs are related data with money involved: foreign keys, CHECK rules and transactions are enforced by the database itself |
| Login | JWT with bcrypt-hashed passwords | The server doesn't need to keep sessions |
| Payments | Razorpay (test mode) | UPI and cards for an Indian store; signature and server-to-server checks |
| Images | Cloudinary | Photos live on a CDN, not on the API server's disk |

## Data model

The schema is in [`backend/schema.sql`](backend/schema.sql) and is created at server start.

| Table | Holds | Keys and constraints |
| --- | --- | --- |
| `users` | name, email, password hash, role | PK `id`; UNIQUE `email`; CHECK role |
| `clubs` | name, slug, description | PK `id`; UNIQUE `name`, UNIQUE `slug` |
| `products` | club, name, category, price in paise, image | PK `id`; FK `club_id` (ON DELETE RESTRICT); UNIQUE (`club_id`, `name`); index (`club_id`, `created_at`) |
| `product_variants` | stock for one product in one size | PK (`product_id`, `size`); FK ON DELETE CASCADE; CHECK `stock >= 0` |
| `payment_attempts` | the cart as the server priced it, until paid or expired | PK `razorpay_order_id`; FK `user_id` |
| `orders` | user, payment ids, total in paise, delivery address, status | PK `id`; UNIQUE `razorpay_order_id`; index (`user_id`, `created_at`) |
| `order_items` | one line: product, club, copied name, size, quantity, price paid | FK `order_id` (CASCADE); FK `product_id` (SET NULL) |

Design decisions:

- **Normalised to third normal form.** Sizes are their own table (no lists inside a column), and `order_items` links orders and products (many-to-many).
- **Deliberate copies in `order_items`.** Name, club name and price are copied in, because an order is a record of what was bought and must not change when a product is edited or deleted.
- **Money in integer paise**, so sums are exact.
- **Total stock is calculated** from the size rows, never stored.

## How an order is placed

1. The browser sends only cart lines (product, size, quantity). The server prices them from the database and saves that snapshot with a Razorpay order id.
2. The student pays in the Razorpay window.
3. The server checks the payment signature, asks Razorpay for the captured payment, and compares the amount with the snapshot.
4. In **one transaction** it reduces the stock of every line with `UPDATE ... WHERE stock >= qty`, saves the order and its items, and marks the snapshot used. If any size has run out, everything is undone.
5. `UNIQUE (razorpay_order_id)` means a repeated request can't create a second order.

The full story, with the attacks each step stops, is in [docs/HOW_CHECKOUT_WORKS.md](docs/HOW_CHECKOUT_WORKS.md).

## Known limitations

- If stock runs out after payment is captured, the order is refused and the refund is manual.
- One admin role manages every club. A per-club admin role is the next step.
- A stock conflict returns HTTP 409. Reload the product and reapply your edits. The form does not merge changes automatically.
- The product list is not paginated.
- No Razorpay webhook yet: if a student pays and closes the tab before the order is saved, the payment has no order.
- The public preview uses the seed catalog. Accounts, checkout and admin operations require the full backend.

## Other commands

| Command (from the project root) | What it does |
| --- | --- |
| `npm run lint` | Checks the frontend code for mistakes |
| `npm run build` | Builds the React app into `frontend/dist` |
| `npm start` | Runs the API only (with `NODE_ENV=production` it also serves `frontend/dist`) |

To open the shop on your phone, run `npx vite --host 0.0.0.0` inside `frontend` and visit `http://<your-computer's-IP>:3000` on the same Wi-Fi.

### Public catalog preview

Run `node build-catalog.cjs` after changing `backend/catalog.js`, then `VITE_CATALOG_ONLY=1 npm run build`. Serve `frontend/dist` with a fallback to `index.html` for browser routes. The normal build uses the Express API.
