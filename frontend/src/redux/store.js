// The Redux store: the one place that holds the cart for the whole app.
import { configureStore } from '@reduxjs/toolkit';
import cartReducer from './cartSlice';

export const store = configureStore({
  reducer: {
    cart: cartReducer,
  },
});

// Every time the cart changes, save it in the browser so a refresh doesn't empty it.
store.subscribe(() => {
  const cartItems = store.getState().cart.cartItems;
  localStorage.setItem('cartItems', JSON.stringify(cartItems));
});
