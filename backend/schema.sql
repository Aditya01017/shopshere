-- Shopshere (PEC club merchandise store) schema for PostgreSQL.
-- Run automatically at server start; every statement is safe to run again.
-- Money is stored as whole paise (INT) so sums are exact; the API returns rupees.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clubs (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(80)  NOT NULL UNIQUE,
  slug        VARCHAR(80)  NOT NULL UNIQUE,
  description VARCHAR(500) NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- A club has many products (one-to-many). ON DELETE RESTRICT: the database refuses
-- to delete a club that still has products.
CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  club_id     INT           NOT NULL REFERENCES clubs (id) ON DELETE RESTRICT,
  name        VARCHAR(150)  NOT NULL,
  description VARCHAR(3000) NOT NULL,
  category    VARCHAR(100)  NOT NULL,
  price_paise INT           NOT NULL CHECK (price_paise BETWEEN 0 AND 100000000),
  image_url   VARCHAR(2048) NOT NULL,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  UNIQUE (club_id, name)
);
-- "This club's products, newest first": equality column, then the sort column.
-- More photos of the same product (back, close-up...), shown as a gallery on its page.
-- image_url stays the main photo used in the grid and the cart.
ALTER TABLE products ADD COLUMN IF NOT EXISTS extra_image_urls TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS idx_products_club_created ON products (club_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_created ON products (created_at DESC);

-- One row per product and size. The composite primary key means a size can appear
-- only once per product. CHECK (stock >= 0) means stock can never go negative,
-- even if application code has a bug.
CREATE TABLE IF NOT EXISTS product_variants (
  product_id INT         NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  size       VARCHAR(10) NOT NULL CHECK (size IN ('One Size', 'XS', 'S', 'M', 'L', 'XL', 'XXL')),
  stock      INT         NOT NULL CHECK (stock BETWEEN 0 AND 100000),
  PRIMARY KEY (product_id, size)
);

-- The cart as the server priced it when payment started. Short-lived: rows past
-- expires_at are deleted by a periodic cleanup in server.js. The item list is kept
-- as JSONB because it is a temporary snapshot that is only ever read whole.
CREATE TABLE IF NOT EXISTS payment_attempts (
  razorpay_order_id VARCHAR(64) PRIMARY KEY,
  user_id           INT         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  items             JSONB       NOT NULL,
  amount_paise      INT         NOT NULL CHECK (amount_paise > 0),
  status            VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  expires_at        TIMESTAMPTZ NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_expires ON payment_attempts (expires_at);

-- UNIQUE (razorpay_order_id): one order per payment, even if the request is retried.
CREATE TABLE IF NOT EXISTS orders (
  id                SERIAL PRIMARY KEY,
  user_id           INT          NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  razorpay_order_id VARCHAR(64)  NOT NULL UNIQUE,
  payment_id        VARCHAR(64)  NOT NULL,
  total_paise       INT          NOT NULL CHECK (total_paise > 0),
  status            VARCHAR(10)  NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Shipped', 'Delivered')),
  ship_full_name    VARCHAR(150) NOT NULL,
  ship_street       VARCHAR(150) NOT NULL,
  ship_city         VARCHAR(150) NOT NULL,
  ship_postal_code  VARCHAR(150) NOT NULL,
  ship_country      VARCHAR(150) NOT NULL,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
-- "My orders, newest first".
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders (user_id, created_at DESC);

-- One row per line of an order. Name, size, club name and price are copied in, so the
-- order stays correct after a product is edited or deleted (product_id becomes NULL).
CREATE TABLE IF NOT EXISTS order_items (
  id               SERIAL PRIMARY KEY,
  order_id         INT          NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id       INT          REFERENCES products (id) ON DELETE SET NULL,
  club_id          INT          REFERENCES clubs (id) ON DELETE SET NULL,
  product_name     VARCHAR(150) NOT NULL,
  club_name        VARCHAR(80)  NOT NULL,
  size             VARCHAR(10)  NOT NULL,
  qty              INT          NOT NULL CHECK (qty BETWEEN 1 AND 20),
  unit_price_paise INT          NOT NULL CHECK (unit_price_paise >= 0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_club ON order_items (club_id);
