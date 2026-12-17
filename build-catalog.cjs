// Build the public preview from the same products used by the database seed.
const fs = require('node:fs');
const { CLUBS, PRODUCTS } = require('./backend/catalog');
const clubs = CLUBS.map((club, i) => ({ ...club, id: i + 1, productCount: 0 }));
const products = PRODUCTS.map(({ club, photos, stock, ...item }, i) => {
  const owner = clubs.find(c => c.slug === club);
  owner.productCount++;
  const images = photos.map(file => '/products/' + file);
  for (const image of images) fs.accessSync('frontend/public' + image);
  const sizes = Object.entries(stock).map(([size, stock]) => ({ size, stock }));
  return { ...item, id: i + 1, clubId: owner.id, clubName: owner.name,
    images, imageUrl: images[0], sizes, totalStock: sizes.reduce((sum, s) => sum + s.stock, 0) };
});
fs.writeFileSync('frontend/src/catalog.json', JSON.stringify({ clubs, products }, null, 2) + '\n');
console.log(clubs.length, 'clubs and', products.length, 'products');
