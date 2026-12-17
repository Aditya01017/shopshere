# The PEC Merch database, from scratch

This guide explains the whole database of PEC Merch: what a database is, how this one was designed step by step,
why it is split into these 7 tables, how it is normalized, and what happens inside it when a student buys a hoodie.
It assumes you know nothing about databases. Read it top to bottom the first time; after that, use the
headings to jump around.

The real thing lives in [`backend/schema.sql`](../backend/schema.sql). Everything below explains that one file.

**Contents**

1. [What is a database?](#1-what-is-a-database)
2. [The words you need](#2-the-words-you-need)
3. [Designing the database, step by step](#3-designing-the-database-step-by-step)
4. [Normalization: why there are 7 tables and not 1](#4-normalization-why-there-are-7-tables-and-not-1)
5. [The ER diagrams](#5-the-er-diagrams)
6. [Every table, column by column](#6-every-table-column-by-column)
7. [The rules that protect the data](#7-the-rules-that-protect-the-data)
8. [Where we break the rules on purpose](#8-where-we-break-the-rules-on-purpose)
9. [What happens in the database when someone buys something](#9-what-happens-in-the-database-when-someone-buys-something)
10. [Indexes: making lookups fast](#10-indexes-making-lookups-fast)
11. [Try it yourself in pgAdmin](#11-try-it-yourself-in-pgadmin)
12. [Questions people will ask you](#12-questions-people-will-ask-you)

---

## 1. What is a database?

Think of a **spreadsheet**. It has sheets, each sheet has columns with headings, and each line below the headings
is one record. A database is the same idea, made strict and safe enough to run a real shop:

| Spreadsheet | Database |
|---|---|
| A file | A **database** (ours is called `pec_merch`) |
| A sheet | A **table** (ours has 7: `users`, `clubs`, `products`...) |
| A column heading | A **column** (`name`, `price_paise`...) |
| A line of data | A **row** (one product, one order...) |
| "Please don't type text in the price column" | A **data type** and **constraints** that the database *enforces* |

Why not just use a spreadsheet or a JSON file?

- **Many people at once.** Fifty students can buy at the same second. A database makes sure two of them can't
  both buy the last hoodie. A file can't do that.
- **Rules that can't be skipped.** The database itself refuses a negative price or an order for a user who doesn't
  exist, even if the code has a bug.
- **Asking questions.** "How much did each club sell?" is one short question in a database, instead of a
  hand-written loop.
- **Nothing half-done.** If saving an order fails halfway, the database undoes the half that happened.

**The software.** The program that stores the data and answers questions is called a **DBMS** (DataBase
Management System). We use **PostgreSQL** (often just "Postgres"), a free, widely used DBMS. Because the data is
stored as tables linked to each other, it is called a **relational** database.

**The language.** You talk to it in **SQL** (Structured Query Language). Four words do most of the work:

```sql
SELECT name, price_paise FROM products WHERE club_id = 2;    -- read rows
INSERT INTO clubs (name, slug) VALUES ('Quiz Club', 'quiz'); -- add a row
UPDATE product_variants SET stock = 9 WHERE product_id = 61 AND size = 'M'; -- change rows
DELETE FROM payment_attempts WHERE expires_at < now();      -- remove rows
```

**Who talks to it.** The browser never touches the database. The chain is:

```mermaid
flowchart LR
  B["Browser<br/>(React website)"] -- "HTTP request<br/>GET /api/products" --> S["Server<br/>(Node.js + Express)"]
  S -- "SQL query" --> D[("PostgreSQL<br/>database: pec_merch")]
  D -- "rows" --> S
  S -- "JSON" --> B
```

pgAdmin is just a window into the same database, for humans.

---

## 2. The words you need

Keep this table open while you read. Each word is explained with an example from this project.

| Word | What it means | Example here |
|---|---|---|
| **Entity** | A kind of "thing" we store facts about. Becomes a table. | A club, a product, an order |
| **Attribute** | One fact about an entity. Becomes a column. | A product's price |
| **Row / record / tuple** | One entity. | The "ACM 2027 Batch Hoodie" row |
| **Data type** | What kind of value a column holds. | `INT`, `VARCHAR(150)`, `TIMESTAMPTZ` |
| **NULL** | "No value / unknown". Different from 0 or an empty text. | `order_items.product_id` becomes NULL if the product is deleted |
| **Primary key (PK)** | The column(s) that identify each row. Unique, never NULL. | `products.id` |
| **Surrogate key** | A made-up number used as the PK. | `id SERIAL` (1, 2, 3...) |
| **Natural key** | A real-world value that is unique anyway. | A user's email |
| **Composite key** | A key made of two or more columns together. | `(product_id, size)` in `product_variants` |
| **Candidate key** | Any column (set) that *could* be the PK because it is unique. | `users.email`, `clubs.slug` |
| **Foreign key (FK)** | A column that points at the PK of another table. This is the "relational" in relational database. | `products.club_id` → `clubs.id` |
| **Relationship** | How two entities are connected. | A club *sells* products |
| **Cardinality** | How many of each side: one-to-one, one-to-many, many-to-many. | One club, many products |
| **Constraint** | A rule the database enforces on the data. | `CHECK (stock >= 0)` |
| **Index** | A sorted lookup list that makes finding rows fast, like a book's index. | `idx_orders_user_created` |
| **Join** | Combining rows of two tables using a key. | A product joined to its club, to show the club's name |
| **Transaction** | Several SQL statements that succeed together or fail together. | Saving an order |
| **Schema** | The design: which tables, columns, types and rules exist. | The whole of `schema.sql` |
| **Normalization** | Splitting data into tables so each fact is stored once. | Section 4 |
| **ER diagram** | A picture of entities and their relationships. | Section 5 |

---

## 3. Designing the database, step by step

This is the order you would follow to design any database, shown on this project.

### Step 1: Write down what the shop must do, in plain sentences

From the project's requirements:

1. Students **create an account** and **log in**. Some accounts are **admins**.
2. The seed includes **20 PEC clubs and teams**, 11 with merchandise. Each **product belongs to one club**.
3. A product comes in **sizes** (S, M, L...), and **each size has its own stock**. A tote bag has one size.
4. A student **pays with Razorpay** and an **order** is saved, with a **delivery address**.
5. One order can contain **several products**, each in a size and a quantity.
6. Admins **move an order** from Pending to Shipped to Delivered.
7. Admins **see sales per club**.
8. We must **never sell more than we have**, never create **two orders for one payment**, and never trust a
   **price sent by the browser**.

### Step 2: Underline the nouns. They become the entities (tables)

> Students create an **account**... Each **product** belongs to one **club**... each **size** has its own
> **stock**... an **order** is saved... One order can contain several products, each in a size and a
> **quantity** (an **order line**)... before paying, we remember what we priced (a **payment attempt**).

That gives us the entities:

| Entity | Table | One row is... |
|---|---|---|
| User (student or admin) | `users` | one account |
| Club | `clubs` | one club or fest team |
| Product | `products` | one item for sale, e.g. "ACM 2027 Batch Hoodie" |
| Product size | `product_variants` | one size of one product, with its stock, e.g. "that hoodie in M: 12 left" |
| Order | `orders` | one completed purchase |
| Order line | `order_items` | one product-and-size inside an order, e.g. "2 × hoodie in M" |
| Payment attempt | `payment_attempts` | a cart the server priced, waiting for the payment to finish |

Some nouns did **not** become tables: "stock" and "quantity" are facts *about* something (attributes), and
"delivery address" is a set of facts about an order (columns of `orders`). A noun becomes its own table when it
has its own facts and can appear many times.

### Step 3: Underline the verbs. They become relationships

| Sentence | Relationship | Cardinality |
|---|---|---|
| A club **sells** products | clubs → products | one club, many products |
| A product **comes in** sizes | products → product_variants | one product, many sizes |
| A user **places** orders | users → orders | one user, many orders |
| An order **contains** lines | orders → order_items | one order, many lines |
| A line **is for** a product | products → order_items | one product, many lines (across all orders) |
| A user **starts** payment attempts | users → payment_attempts | one user, many attempts |

**The three kinds of cardinality**

- **One-to-one (1:1)**: each A has at most one B. Rare. Example: one person, one passport.
- **One-to-many (1:N)**: each A has many Bs, each B has one A. The most common. One club, many products.
- **Many-to-many (M:N)**: each A has many Bs *and* each B has many As. An order has many products, and a product
  appears in many orders.

**How each kind is stored**

- **1:N**: put a foreign key on the "many" side. Each product row stores its `club_id`. (You can't store a list of
  product ids inside the club row: a column holds one value.)
- **M:N**: a relational database cannot link two tables M:N directly. You add a **junction table** in between that
  holds one row per pair. Our junction table is `order_items`: one row per (order, product, size). It turns one M:N
  into two 1:Ns, and it has its own facts too (quantity, price paid).

### Step 4: List the attributes of each entity

Ask "what do we need to know about one of these?":

- **User**: name, email, password (stored as a hash, never in plain text), role, when they joined.
- **Club**: name, a URL-friendly name (slug), description.
- **Product**: name, description, category, price, photos, which club sells it.
- **Product size**: which product, which size, how many in stock.
- **Order**: who bought it, the Razorpay ids, the total paid, the status, the delivery address, when.
- **Order line**: which order, which product, the size, the quantity, the price per item.
- **Payment attempt**: the Razorpay order id, who, what was priced, the amount, whether it was used, when it expires.

### Step 5: Choose a primary key for each table

Every table needs a way to point at exactly one row.

- Most tables use a **surrogate key**: `id SERIAL PRIMARY KEY`. `SERIAL` means "Postgres gives each new row the
  next number". We prefer this to natural keys because real-world values change (a club can be renamed, a student
  can change their email) and a key should never change, since other tables point at it.
- `product_variants` uses a **composite key** `(product_id, size)`: a size of a product is identified by the
  product *and* the size together. That also makes "hoodie 61 in size M twice" impossible.
- `payment_attempts` uses a **natural key**, `razorpay_order_id`, because Razorpay already gives every attempt a
  unique id and we always look attempts up by it.

Natural keys that are not the PK are still declared **UNIQUE**, so duplicates are impossible:
`users.email`, `clubs.name`, `clubs.slug`, `orders.razorpay_order_id`, and `(club_id, name)` in `products`
(two different clubs may both sell a "Tee", but one club can't list two products with the same name).

### Step 6: Choose data types carefully

| Choice | Why |
|---|---|
| **Money as whole paise in `INT`** (`price_paise = 99900` for ₹999) | Decimal fractions like 0.1 can't be stored exactly in binary floating point, so `0.1 + 0.2` gives `0.30000000000000004`. Whole numbers add up exactly. The API converts to rupees only when sending data out. |
| `VARCHAR(n)` with a limit | Stops absurdly long input (a 1 MB "name"). |
| `TIMESTAMPTZ` | A date and time with its time zone, so "when" is never ambiguous. |
| `JSONB` for `payment_attempts.items` | A temporary snapshot of the cart, always read whole (see section 8). |
| `TEXT[]` (a list of text) for `products.extra_image_urls` | The extra photos of a product, always read whole (see section 8). |

### Step 7: Add rules (constraints) so bad data can't get in

Sizes must be one of 7 values, stock can't go negative, a status can only be Pending, Shipped or Delivered, and so
on. Section 7 lists all of them.

### Step 8: Normalize, then decide where to deliberately not

That's the next section.

---

## 4. Normalization: why there are 7 tables and not 1

**Normalization** is a step-by-step way to split data into tables so that **each fact is stored in exactly one
place**. The steps are called **normal forms**: 1NF, 2NF, 3NF and BCNF. Each one fixes a kind of duplication.

### The problem: one big table

Imagine a beginner stores every order in one sheet:

| order | student | student_email | club | club_desc | product | price | sizes_and_stock | qty | address |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Riya | riya@x.in | ACM-CSS | Computer science society | ACM 2027 Hoodie | 1099 | S:5, M:12, L:12 | 1 | Hostel 3, Chd |
| 1 | Riya | riya@x.in | SAE PEC | Motorsport team | SAE Racing Tee | 499 | S:6, M:14 | 2 | Hostel 3, Chd |
| 2 | Kabir | kabir@x.in | ACM-CSS | Computer science society | ACM 2027 Hoodie | 1099 | S:5, M:11, L:12 | 1 | Sector 12 |

It looks fine until you use it. These problems are called **anomalies**:

- **Update anomaly.** ACM-CSS changes its description. You must edit every row that mentions ACM-CSS. Miss one,
  and the database now disagrees with itself.
- **Insert anomaly.** A new club joins but hasn't sold anything yet. There's no order to put it in, so you can't
  record the club at all.
- **Delete anomaly.** Kabir's order is the only one with a certain product. Delete the order, and you've lost the
  product's price too.
- **Unreadable lists.** `S:5, M:12, L:12` packs three facts in one cell. "How many M are left?" needs text parsing,
  and nothing stops someone typing `M:-3`.

### First normal form (1NF): one value per cell

> **Rule:** every cell holds a single value, and there are no repeating groups of columns.

`sizes_and_stock` breaks it. Fix: give sizes their own table, one row per size:

| product_id | size | stock |
|---|---|---|
| 61 | S | 5 |
| 61 | M | 12 |
| 61 | L | 12 |

That's our **`product_variants`** table. Now "how many M?" is a simple question, and `CHECK (stock >= 0)` can
guard every single number.

### Second normal form (2NF): no facts about *part* of a key

> **Rule:** in 1NF, and when the key has several columns, every other column must depend on the **whole** key,
> not just part of it.

`product_variants` has a two-column key `(product_id, size)`. Ask of each other column: "do I need both to know
this?"

- `stock`: yes. The stock of the hoodie in M needs the product *and* the size. ✅ Stays.
- If we had put `price` here: the price depends on the product only, not the size. That is a **partial
  dependency**, and the price would repeat on every size row (and could disagree). ❌ So price lives in `products`.

The same test on the one-big-table's order lines `(order, product)`: the student's name depends on the order only,
the club depends on the product only. All of them move out to their own tables.

### Third normal form (3NF): no facts about a non-key column

> **Rule:** in 2NF, and no column depends on another column that isn't a key. ("Every fact depends on the key, the
> whole key, and nothing but the key.")

In the big table, `club_desc` depends on `club`, which depends on `product`. That chain
(product → club → club description) is a **transitive dependency**. Fix: put clubs in their own table and keep only
`club_id` in `products`:

```
products: id, name, price_paise, club_id ──► clubs: id, name, description
```

Now a club's description is stored once, in `clubs`. Change it once and every product page shows the new text.

Likewise `student` and `student_email` depend on who placed the order, so they live once in `users`, and `orders`
only keeps `user_id`.

### BCNF (Boyce–Codd normal form): every "decider" is a key

> **Rule:** for every dependency "A decides B", A must be a key (or contain one).

A stricter version of 3NF. Example: in `clubs`, the `slug` is made from the name ("Music Club" → `music-club`), so
the name decides the slug. That's allowed because `name` is itself unique (a candidate key).

### Where we ended up

```mermaid
flowchart TD
  A["One big table<br/>(orders + students + clubs + products + sizes)"] -->|"1NF: one value per cell<br/>sizes get their own rows"| B["product_variants split out"]
  B -->|"2NF: price depends on product, not size<br/>student depends on order, not product"| C["products, users, orders split out"]
  C -->|"3NF: club description depends on club,<br/>not on product"| D["clubs split out"]
  D -->|"M:N orders ↔ products<br/>needs a junction table"| E["order_items"]
  E --> F["7 tables:<br/>users · clubs · products · product_variants<br/>orders · order_items · payment_attempts"]
```

**Normal form of each table**

| Table | Key | 1NF | 2NF | 3NF / BCNF | Notes |
|---|---|---|---|---|---|
| `users` | `id` (also `email`) | ✅ | ✅ | ✅ | |
| `clubs` | `id` (also `name`, `slug`) | ✅ | ✅ | ✅ | slug comes from name, but name is a key |
| `products` | `id` (also `club_id, name`) | ⚠️ | ✅ | ✅ | `extra_image_urls` is a list, on purpose (section 8) |
| `product_variants` | `(product_id, size)` | ✅ | ✅ | ✅ | the textbook 2NF example |
| `orders` | `id` (also `razorpay_order_id`) | ✅ | ✅ | ✅* | *`total_paise` could be computed from the lines; kept on purpose (section 8) |
| `order_items` | `id` | ✅ | ✅ | ✅* | *copied name/club/price are history, not duplicates (section 8) |
| `payment_attempts` | `razorpay_order_id` | ⚠️ | ✅ | ✅ | `items` is JSON, on purpose (section 8) |

---

## 5. The ER diagrams

An **ER (Entity–Relationship) diagram** is a map of the database. Boxes are entities (tables); lines are
relationships. The marks at the ends of a line say "how many", in **crow's foot notation**:

| Mark at the end of a line | Read it as |
|---|---|
| `\|\|` (two bars) | exactly one |
| `o\|` (circle and bar) | zero or one |
| `\|{` (bar and crow's foot) | one or more |
| `o{` (circle and crow's foot) | zero or more |

Read a line from one box, across, to the mark at the *other* end. `CLUBS ||--o{ PRODUCTS` reads: "one club sells
**zero or more** products; each product is sold by **exactly one** club."

### Diagram 1: the big picture (entities and relationships only)

Start teaching with this one.

```mermaid
erDiagram
  USERS ||--o{ ORDERS : "places"
  USERS ||--o{ PAYMENT_ATTEMPTS : "starts"
  CLUBS ||--o{ PRODUCTS : "sells"
  PRODUCTS ||--|{ PRODUCT_VARIANTS : "comes in (sizes)"
  ORDERS ||--|{ ORDER_ITEMS : "contains"
  PRODUCTS |o--o{ ORDER_ITEMS : "is bought as"
  CLUBS |o--o{ ORDER_ITEMS : "gets credit for"
```

How to read each line:

- A **user** places zero or more **orders**; each order belongs to exactly one user.
- A user starts zero or more **payment attempts**; each attempt belongs to one user.
- A **club** sells zero or more **products**; each product belongs to exactly one club.
- A **product** comes in one or more **sizes**; each size row belongs to exactly one product.
- An **order** contains one or more **order items**; each item belongs to exactly one order.
- A product is bought as zero or more order items; each order item points at **zero or one** product. Zero, because
  the product may have been deleted since; the order still has to show what was bought.
- The same for the club, which is what makes "sales per club" possible.

**The many-to-many hidden in there.** Orders and products are M:N: an order has many products, and a product is in
many orders. `ORDER_ITEMS` sits in the middle and turns it into two one-to-many lines:

```mermaid
erDiagram
  ORDERS ||--|{ ORDER_ITEMS : "has lines"
  PRODUCTS |o--o{ ORDER_ITEMS : "appears in"
```

### Diagram 2: the full logical diagram (every column)

`PK` = primary key, `FK` = foreign key, `UK` = unique.

```mermaid
erDiagram
  USERS {
    int id PK
    varchar name
    varchar email UK
    text password_hash "bcrypt hash, never the password"
    varchar role "user or admin"
    timestamptz created_at
  }
  CLUBS {
    int id PK
    varchar name UK
    varchar slug UK "music-club"
    varchar description
    timestamptz created_at
  }
  PRODUCTS {
    int id PK
    int club_id FK "UK together with name"
    varchar name
    varchar description
    varchar category "Hoodies, T-Shirts..."
    int price_paise "99900 = Rs 999"
    varchar image_url "main photo"
    text_array extra_image_urls "back, close-up..."
    timestamptz created_at
    timestamptz updated_at
  }
  PRODUCT_VARIANTS {
    int product_id PK, FK
    varchar size PK "One Size, XS...XXL"
    int stock "never below 0"
  }
  ORDERS {
    int id PK
    int user_id FK
    varchar razorpay_order_id UK "one order per payment"
    varchar payment_id
    int total_paise
    varchar status "Pending, Shipped, Delivered"
    varchar ship_full_name
    varchar ship_street
    varchar ship_city
    varchar ship_postal_code
    varchar ship_country
    timestamptz created_at
  }
  ORDER_ITEMS {
    int id PK
    int order_id FK
    int product_id FK "NULL if product deleted"
    int club_id FK "NULL if club deleted"
    varchar product_name "copied at purchase"
    varchar club_name "copied at purchase"
    varchar size
    int qty "1 to 20"
    int unit_price_paise "price paid, copied"
  }
  PAYMENT_ATTEMPTS {
    varchar razorpay_order_id PK
    int user_id FK
    jsonb items "cart as priced by server"
    int amount_paise
    varchar status "pending or completed"
    timestamptz expires_at "24 hours"
    timestamptz created_at
  }

  USERS ||--o{ ORDERS : "places"
  USERS ||--o{ PAYMENT_ATTEMPTS : "starts"
  CLUBS ||--o{ PRODUCTS : "sells"
  PRODUCTS ||--|{ PRODUCT_VARIANTS : "comes in"
  ORDERS ||--|{ ORDER_ITEMS : "contains"
  PRODUCTS |o--o{ ORDER_ITEMS : "is bought as"
  CLUBS |o--o{ ORDER_ITEMS : "gets credit for"
```

**One link that is *not* in the diagram.** A finished payment attempt and its order share the same
`razorpay_order_id`, so they are linked 1:1 *by value*. There is deliberately no foreign key between them: attempts
are temporary and get deleted after 24 hours, while orders must stay forever. A foreign key would either block that
cleanup or delete orders with it.

### Diagram 3: what happens when you delete something

Every foreign key says what to do when the row it points at is deleted. We chose a different answer for each, based
on what makes sense in a shop:

```mermaid
flowchart LR
  C["Delete a club"] -->|"RESTRICT: refused<br/>while it still has products"| P1["products"]
  P["Delete a product"] -->|"CASCADE: its sizes<br/>are deleted too"| V["product_variants"]
  P -->|"SET NULL: old order lines keep<br/>their copied name and price"| I["order_items"]
  O["Delete an order"] -->|"CASCADE: its lines<br/>are deleted too"| I
  U["Delete a user"] -->|"RESTRICT: refused<br/>while they have orders"| O2["orders"]
  U -->|"CASCADE: their unfinished<br/>payment attempts go too"| A["payment_attempts"]
```

| Choice | Meaning | Used where, and why |
|---|---|---|
| `RESTRICT` | Refuse the delete. | A club with products, a user with orders. Deleting them would silently wipe products or sales history. |
| `CASCADE` | Delete the children too. | A product's sizes, an order's lines, a user's payment attempts. They mean nothing on their own. |
| `SET NULL` | Keep the child, blank out the link. | Order lines when a product or club is deleted. The sale really happened, and the line still has its copied name and price. |

---

## 6. Every table, column by column

### `users`: everyone who can log in

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | `SERIAL` | PK | |
| `name` | `VARCHAR(100)` | NOT NULL | Shown in the navbar and emails |
| `email` | `VARCHAR(254)` | NOT NULL, **UNIQUE** | The login name. 254 is the longest valid email. UNIQUE means one account per email. |
| `password_hash` | `TEXT` | NOT NULL | A **bcrypt hash** of the password, never the password. If the database leaks, the passwords don't. |
| `role` | `VARCHAR(10)` | `CHECK (role IN ('user','admin'))`, default `'user'` | Admin pages check this. New accounts can never start as admin. |
| `created_at` | `TIMESTAMPTZ` | default `now()` | |

### `clubs`: who sells

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | `SERIAL` | PK | |
| `name` | `VARCHAR(80)` | NOT NULL, UNIQUE | "ACM-CSS" |
| `slug` | `VARCHAR(80)` | NOT NULL, UNIQUE | "acm-css", a URL-safe version of the name |
| `description` | `VARCHAR(500)` | default `''` | Shown on the Clubs page |
| `created_at` | `TIMESTAMPTZ` | default `now()` | |

### `products`: what is for sale

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | `SERIAL` | PK | |
| `club_id` | `INT` | FK → `clubs.id`, `ON DELETE RESTRICT` | The club that sells it |
| `name` | `VARCHAR(150)` | NOT NULL; `UNIQUE (club_id, name)` | No club lists the same name twice |
| `description` | `VARCHAR(3000)` | NOT NULL | |
| `category` | `VARCHAR(100)` | NOT NULL | Hoodies, T-Shirts... Free text, so admins can add new ones |
| `price_paise` | `INT` | `CHECK (price_paise BETWEEN 0 AND 100000000)`, i.e. up to ₹10 lakh | Whole paise, see step 6 |
| `image_url` | `VARCHAR(2048)` | NOT NULL | Main photo, used in the grid and the cart |
| `extra_image_urls` | `TEXT[]` | default empty list | Other photos for the gallery |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | | Newest-first sorting |

Price lives here, not per size, because in this shop every size costs the same (2NF, section 4).

### `product_variants`: sizes and their stock

| Column | Type | Rules | Why |
|---|---|---|---|
| `product_id` | `INT` | PK part 1, FK → `products.id`, `ON DELETE CASCADE` | |
| `size` | `VARCHAR(10)` | PK part 2, `CHECK (size IN ('One Size','XS','S','M','L','XL','XXL'))` | |
| `stock` | `INT` | `CHECK (stock BETWEEN 0 AND 100000)` | **The overselling guard.** The database itself refuses a negative stock. |

Example rows for one hoodie:

| product_id | size | stock |
|---|---|---|
| 61 | S | 5 |
| 61 | M | 12 |
| 61 | L | 12 |
| 61 | XL | 3 |

### `orders`: one row per completed purchase

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | `SERIAL` | PK | The order number students see |
| `user_id` | `INT` | FK → `users.id`, `ON DELETE RESTRICT` | Who bought it |
| `razorpay_order_id` | `VARCHAR(64)` | NOT NULL, **UNIQUE** | **The duplicate-order guard.** One payment can create only one order. |
| `payment_id` | `VARCHAR(64)` | NOT NULL | Razorpay's id for the payment, for support and refunds |
| `total_paise` | `INT` | `CHECK (> 0)` | What was charged |
| `status` | `VARCHAR(10)` | `CHECK (status IN ('Pending','Shipped','Delivered'))` | The server only allows forward moves |
| `ship_full_name` ... `ship_country` | `VARCHAR(150)` | NOT NULL | The address **for this order** (section 8) |
| `created_at` | `TIMESTAMPTZ` | default `now()` | |

### `order_items`: the lines of an order (the junction table)

| Column | Type | Rules | Why |
|---|---|---|---|
| `id` | `SERIAL` | PK | |
| `order_id` | `INT` | FK → `orders.id`, `ON DELETE CASCADE` | |
| `product_id` | `INT` | FK → `products.id`, `ON DELETE SET NULL`, **can be NULL** | Link to the product while it exists |
| `club_id` | `INT` | FK → `clubs.id`, `ON DELETE SET NULL` | For sales per club |
| `product_name`, `club_name` | `VARCHAR` | NOT NULL | Copied at purchase (section 8) |
| `size` | `VARCHAR(10)` | NOT NULL | |
| `qty` | `INT` | `CHECK (qty BETWEEN 1 AND 20)` | |
| `unit_price_paise` | `INT` | `CHECK (>= 0)` | The price **paid**, copied at purchase |

### `payment_attempts`: carts waiting for payment

| Column | Type | Rules | Why |
|---|---|---|---|
| `razorpay_order_id` | `VARCHAR(64)` | PK | Razorpay's id for this payment request |
| `user_id` | `INT` | FK → `users.id`, `ON DELETE CASCADE` | Only this user can finish it |
| `items` | `JSONB` | NOT NULL | The cart as **the server** priced it |
| `amount_paise` | `INT` | `CHECK (> 0)` | The total the server worked out. Razorpay's charge must equal this. |
| `status` | `VARCHAR(10)` | `'pending'` or `'completed'` | A completed attempt can't be used again |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL | 24 hours. Expired rows are deleted every hour by the server. |
| `created_at` | `TIMESTAMPTZ` | default `now()` | |

This table is how the server **blocks price tampering**: the price comes from the database at the moment payment
starts, and the order is later built from this saved copy, never from anything the browser sends.

---

## 7. The rules that protect the data

Rules in the database are the last line of defence. Even if the server code has a bug, these can't be broken.

| Kind | What it does | Examples here |
|---|---|---|
| `NOT NULL` | The value must be given | Every name, price, address field |
| `UNIQUE` | No two rows may share it | `users.email`, `orders.razorpay_order_id`, `(club_id, name)` |
| `PRIMARY KEY` | UNIQUE + NOT NULL, identifies the row | `id`, `(product_id, size)` |
| `FOREIGN KEY` | Must point at a row that exists | `products.club_id`, `order_items.order_id` |
| `CHECK` | Any yes/no condition | `stock >= 0`, `qty BETWEEN 1 AND 20`, `status IN (...)`, `role IN (...)` |
| `DEFAULT` | Value used when none is given | `role = 'user'`, `created_at = now()` |

When a rule is broken, Postgres refuses the statement with an error code. The server turns the useful ones into
friendly messages (`backend/utils/helpers.js`):

| Code | Meaning | Message the app shows |
|---|---|---|
| `23505` | UNIQUE broken | "An account with this email already exists." |
| `23503` | Foreign key broken: pointing at a row that doesn't exist, **or** deleting a row that others still point at (RESTRICT) | "That club does not exist." / "Delete or move this club's products first." |
| `23514` | CHECK broken | (the server checks input first, so users rarely reach this) |

**Why `CHECK` instead of lookup tables?** Sizes, roles and statuses could each have their own table
(`sizes`, `roles`, `statuses`). For short lists that almost never change, a `CHECK (... IN (...))` gives the same
protection with fewer tables. Clubs and categories change often, so clubs got a real table, and category is free
text.

---

## 8. Where we break the rules on purpose

Normalization is a strong default, not a law. Real designs bend it when there's a clear reason. **Being able to
explain these is what shows you understand normalization**, not just that you memorised it.

### 1. Order lines copy the product's name, club and price

`order_items` stores `product_name`, `club_name` and `unit_price_paise`, which also exist in `products` and
`clubs`. Isn't that the duplication 3NF removes?

No, because they are **different facts**:

- `products.price_paise` = "what this hoodie costs **now**"
- `order_items.unit_price_paise` = "what Riya **paid** on 12 Dec"

If the club raises the price next month, Riya's receipt must still say ₹1,099. If the product is deleted, her
order must still say what she bought. A copy taken at the moment of purchase is called a **snapshot**, and it's
standard in every shop, invoice and bank. (`club_id` and `product_id` are kept too, as links while they exist.)

### 2. The delivery address lives on the order, not on the user

A student may ship one order to the hostel and the next one home. Each order's address is a fact about **that
order**. The same idea as the snapshot.

### 3. `orders.total_paise` could be computed from the lines

Adding up `qty × unit_price_paise` of an order's lines gives the total, so storing it is technically redundant.
We keep it because it is **the amount Razorpay actually charged**, checked at payment time. It's a record of
money, not a convenience.

### 4. `payment_attempts.items` is JSON

A list of cart lines inside one cell breaks 1NF. It's acceptable here because the data is a **temporary snapshot**
(deleted after 24 hours), always written and read **as a whole**, and never searched or joined. Once the payment is
confirmed, it's turned into proper `order_items` rows. A separate `payment_attempt_items` table would add joins and
code for no benefit.

### 5. `products.extra_image_urls` is a list

Same reasoning: photos are only ever read as "all photos of this product", never searched one by one. If we later
needed per-photo data (alt text, order, who uploaded it), the textbook fix is a `product_images` table with one
row per photo.

> **Rule of thumb to teach:** normalize by default. Break a rule only when you can name the reason, and when the
> copied data is either *history* (snapshots) or *never queried piece by piece*.

---

## 9. What happens in the database when someone buys something

This is where the design pays off: preventing overselling, duplicate orders and price tampering is mostly the
database's job.

```mermaid
sequenceDiagram
  autonumber
  actor S as Student (browser)
  participant API as Server
  participant DB as PostgreSQL
  participant RZ as Razorpay

  S->>API: Pay for cart [{productId 61, size M, qty 1}]
  API->>DB: SELECT price_paise, stock FROM products JOIN product_variants ...
  DB-->>API: price 109900 paise, stock 12
  API->>RZ: Create order for 109900 paise
  RZ-->>API: razorpay_order_id = order_ABC
  API->>DB: INSERT INTO payment_attempts (order_ABC, user, items, 109900, expires in 24h)
  API-->>S: Open the Razorpay window
  S->>RZ: Pays
  S->>API: Here is order_ABC, the payment id and the signature
  API->>DB: SELECT * FROM payment_attempts WHERE id = order_ABC AND user = me AND status = 'pending'
  API->>RZ: Is this payment real, captured, and 109900 INR?
  Note over API,DB: BEGIN transaction: all of this, or none of it
  API->>DB: UPDATE product_variants SET stock = stock - 1 WHERE ... AND stock >= 1
  API->>DB: INSERT INTO orders (... razorpay_order_id = order_ABC ...)
  API->>DB: INSERT INTO order_items (...)
  API->>DB: UPDATE payment_attempts SET status = 'completed'
  Note over API,DB: COMMIT
  API-->>S: Order #42 placed
```

### Transactions and ACID

Steps 13–16 run inside one **transaction**: `BEGIN` ... `COMMIT`. If anything fails in between (say, the hoodie
sold out), the server sends `ROLLBACK` and **every** change in the transaction is undone. The stock goes back, and
no half-saved order is left behind.

Transactions give four guarantees, remembered as **ACID**:

| Letter | Means | Here |
|---|---|---|
| **A**tomicity | All or nothing | Stock, order, lines and attempt are saved together, or not at all |
| **C**onsistency | Rules hold before and after | `CHECK (stock >= 0)` still holds after every order |
| **I**solation | Simultaneous transactions don't trip over each other | Two buyers of the last hoodie (below) |
| **D**urability | Once committed, it survives a crash | A placed order is never lost |

### How overselling is prevented

```sql
UPDATE product_variants
SET stock = stock - 1
WHERE product_id = 61 AND size = 'M' AND stock >= 1;
```

Checking and subtracting happen in **one** statement. When two students buy the last one at the same moment,
Postgres **locks the row** for the first update. The second waits, then sees `stock = 0`, so its `WHERE` matches
nothing and it changes **0 rows**. The server sees "0 rows changed", rolls back, and tells that student it sold out.

The wrong way, which has a race condition:

```
1. SELECT stock  → both students read 1
2. if stock >= 1 → both pass
3. UPDATE stock = stock - 1 → stock is now -1: sold twice
```

And if the code ever got that wrong, `CHECK (stock >= 0)` would still refuse the second update.

**Deadlocks.** When a cart has several lines, the server updates them sorted by `(product_id, size)`. If two carts
locked the same rows in opposite orders, each could wait for the other forever (a **deadlock**). Sorting means
everyone locks in the same order, so it can't happen.

### How duplicate orders are prevented

`UNIQUE (razorpay_order_id)` on `orders`. If the browser sends "payment done" twice, say from a double click or a
retry on a slow network, the second `INSERT` breaks the rule. Postgres refuses it (`23505`), and the server returns
the order that already exists. There's exactly one order per payment, no matter how many requests arrive.

### How price tampering is prevented

The browser only sends *which* products, sizes and quantities. Prices come from `products` at step 2, are frozen in
`payment_attempts`, and Razorpay must confirm it charged exactly `amount_paise`. Editing the price in the browser
changes nothing.

### Sales per club (the admin dashboard)

Because each order line remembers its club, one query answers it:

```sql
SELECT club_name,
       SUM(qty)                    AS units_sold,
       SUM(qty * unit_price_paise) AS revenue_paise
FROM order_items
GROUP BY club_name
ORDER BY revenue_paise DESC;
```

`GROUP BY` puts the lines into one bucket per club, and `SUM` adds each bucket up.

---

## 10. Indexes: making lookups fast

Without an index, finding "Riya's orders" means reading **every** order (a full table scan). An index is a sorted
list of one column's values pointing at their rows, like the index at the back of a book.

| Index | Speeds up |
|---|---|
| Every PRIMARY KEY and UNIQUE rule | Postgres builds these automatically. Looking up by `id`, `email`, `razorpay_order_id`... |
| `idx_orders_user_created (user_id, created_at DESC)` | "My orders, newest first": find the user, already sorted by date |
| `idx_products_club_created (club_id, created_at DESC)` | The shop filtered by club, newest first |
| `idx_products_created (created_at DESC)` | The shop with no filter, newest first |
| `idx_order_items_order (order_id)` | Loading the lines of an order |
| `idx_order_items_club (club_id)` | Sales per club |
| `idx_payment_attempts_expires (expires_at)` | The hourly cleanup of expired attempts |

**Why put two columns in one index?** In `(user_id, created_at DESC)`, the order matters: first the column you
filter by with `=`, then the column you sort by. Postgres jumps to the user's part of the list, and the rows are
already in date order, so no sorting is needed.

**Why not index everything?** Every index has to be updated on every insert or update, and it takes disk space.
You index the questions the app actually asks.

---

## 11. Try it yourself in pgAdmin

Open pgAdmin, connect to **PEC Merch**, right-click **pec_merch → Query Tool**, paste a
query, and press **F5**.

**See a table**

```sql
SELECT * FROM clubs ORDER BY name;
```

**Join: each product with its club** (a JOIN matches `products.club_id` to `clubs.id`)

```sql
SELECT p.name AS product, c.name AS club, p.price_paise / 100 AS price_rupees
FROM products p
JOIN clubs c ON c.id = p.club_id
ORDER BY c.name;
```

**Each product's sizes and stock** (one product row joins to several size rows)

```sql
SELECT p.name, v.size, v.stock
FROM products p
JOIN product_variants v ON v.product_id = p.id
ORDER BY p.name, v.size;
```

**Total stock per product** (`GROUP BY` + `SUM`)

```sql
SELECT p.name, SUM(v.stock) AS total_left
FROM products p
JOIN product_variants v ON v.product_id = p.id
GROUP BY p.name
ORDER BY total_left;
```

**Clubs with no products yet** (`LEFT JOIN` keeps clubs even when nothing matches; then keep the empty ones)

```sql
SELECT c.name
FROM clubs c
LEFT JOIN products p ON p.club_id = c.id
WHERE p.id IS NULL;
```

**Watch a rule protect the data.** Each of these is refused by the database:

```sql
UPDATE product_variants SET stock = -1 WHERE size = 'M';               -- CHECK: stock can't be negative
INSERT INTO product_variants (product_id, size, stock) VALUES (1, 'XXXL', 5); -- CHECK: not a valid size
INSERT INTO products (club_id, name, description, category, price_paise, image_url)
VALUES (99999, 'Ghost', 'x', 'x', 100, 'x');                             -- FOREIGN KEY: club 99999 doesn't exist
DELETE FROM clubs WHERE slug = 'acm-css';                               -- RESTRICT: ACM-CSS still has products
```

**Watch a transaction undo itself**

```sql
BEGIN;
UPDATE product_variants SET stock = 0 WHERE size = 'M';
SELECT product_id, stock FROM product_variants WHERE size = 'M';  -- all 0, but only inside this transaction
ROLLBACK;
SELECT product_id, stock FROM product_variants WHERE size = 'M';  -- back to the real numbers
```

---

## 12. Questions people will ask you

**Why PostgreSQL and not MongoDB?**
The data is naturally relational (clubs → products → sizes, orders → lines), and the hardest requirements are about
correctness under concurrent use: no overselling, no duplicate orders, all-or-nothing order saving. Foreign keys,
`CHECK`, `UNIQUE` and transactions give that directly.

**What is normalization, in one sentence?**
Splitting data into tables so each fact is stored in exactly one place, which prevents update, insert and delete
anomalies.

**What normal form is this database in?**
3NF (and BCNF) for the core data. Two columns break 1NF on purpose (`payment_attempts.items`,
`products.extra_image_urls`), and order lines keep snapshots of name and price, which are historical facts rather
than duplicates.

**Isn't copying the price into `order_items` denormalization?**
It looks like it, but it's a different fact: the price *paid*, not the *current* price. Without it, changing a
price would rewrite every past receipt.

**Why is `product_variants` a separate table?**
Stock depends on the product *and* the size. Separate rows let the database guard each stock number with
`CHECK (stock >= 0)` and update it atomically. Price stays in `products` because it depends on the product only (2NF).

**Which table resolves the many-to-many?**
`order_items`, between `orders` and `products`.

**How do you stop two people buying the last item?**
A single conditional `UPDATE ... SET stock = stock - qty WHERE ... AND stock >= qty` inside a transaction. The row
lock makes the second buyer see the new stock, update 0 rows, and roll back. `CHECK (stock >= 0)` is the backstop.

**How do you stop duplicate orders?**
`UNIQUE (razorpay_order_id)` on `orders`. The second insert for the same payment is refused.

**Why store money in paise as an integer?**
Floating-point numbers can't represent most decimal fractions exactly, so sums drift. Integers are exact.

**Why surrogate keys (`id SERIAL`) instead of email or club name?**
Keys must never change, because other tables point at them. Emails and names can change. The natural values are
still protected with `UNIQUE`.

**Why `ON DELETE SET NULL` on `order_items.product_id`?**
Deleting a product must not erase sales history. The line keeps its copied name and price, and only loses the link.

**What would you add next?**
A `product_images` table if photos need their own data. A `price_paise` on `product_variants` if sizes ever cost
different amounts. An `addresses` table if students want saved addresses. A `refunds` table for returns.
