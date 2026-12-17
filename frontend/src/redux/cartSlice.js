// The shopping cart, stored in Redux so every page (navbar, product page, cart, checkout) shares it.
//
// A cart line is one product in one size. The same hoodie in M and in L are two lines.
// Each line looks like: { productId, name, size, clubName, price, imageUrl, qty }
import { createSlice } from '@reduxjs/toolkit';

export const MAX_QTY_PER_LINE = 20; // the server refuses more than 20 of one item

// Is this line the given product in the given size?
function isSameLine(line, productId, size) {
  return line.productId === productId && line.size === size;
}

// Load the cart saved in the browser (see store.js), so it survives a page refresh.
function loadSavedCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('cartItems'));
    if (Array.isArray(saved)) {
      // Keep only lines that have a product, a size and a quantity. Ids are numbers.
      const lines = [];
      for (const line of saved) {
        if (line && line.productId && line.size && line.qty > 0) {
          lines.push({ ...line, productId: Number(line.productId) });
        }
      }
      return lines;
    }
  } catch {
    // the saved cart was broken; start with an empty one
  }
  return [];
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    cartItems: loadSavedCart(),
  },
  // Redux Toolkit lets us "change" state directly here; it makes a safe copy behind the scenes.
  reducers: {
    // Add one of this product in this size.  dispatch(addToCart({ productId, name, size, ... }))
    addToCart(state, action) {
      const item = action.payload;
      const line = state.cartItems.find((l) => isSameLine(l, item.productId, item.size));
      if (line) {
        if (line.qty < MAX_QTY_PER_LINE) {
          line.qty = line.qty + 1;
        }
      } else {
        state.cartItems.push({ ...item, qty: 1 });
      }
    },

    // Set the quantity of a line.  dispatch(setQuantity({ productId, size, qty: 3 }))
    setQuantity(state, action) {
      const { productId, size, qty } = action.payload;
      const line = state.cartItems.find((l) => isSameLine(l, productId, size));
      if (line && qty >= 1 && qty <= MAX_QTY_PER_LINE) {
        line.qty = qty;
      }
    },

    // Remove a line.  dispatch(removeFromCart({ productId, size }))
    removeFromCart(state, action) {
      const { productId, size } = action.payload;
      state.cartItems = state.cartItems.filter((l) => !isSameLine(l, productId, size));
    },

    // Empty the cart (after a successful order).
    clearCart(state) {
      state.cartItems = [];
    },
  },
});

export const { addToCart, setQuantity, removeFromCart, clearCart } = cartSlice.actions;
export default cartSlice.reducer;
