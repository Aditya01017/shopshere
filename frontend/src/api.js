// One helper for every request to our backend, so pages don't repeat the same fetch code.
//
// Examples:
//   const products = await api('/products');
//   const order = await api('/orders', { method: 'POST', body: { ... }, token: user.token });
//
// If the server answers with an error, this throws an Error whose message is the server's
// message (e.g. "Email or password is incorrect."), so pages can show it with setError(error.message).
export async function api(path, options = {}) {
  if (import.meta.env.VITE_CATALOG_ONLY) {
    const { clubs, products } = await import('./catalog.json');
    const url = new URL(path, window.location.origin);
    if (path === '/clubs') return clubs;
    if (url.pathname === '/products') {
      const club = url.searchParams.get('club');
      return club ? products.filter(p => p.clubId === Number(club)) : products;
    }
    if (path.startsWith('/products/')) {
      const item = products.find(p => p.id === Number(path.split('/')[2]));
      if (!item) throw new Error('Product not found.');
      return item;
    }
    throw new Error('Accounts and orders are disabled in the catalog preview.');
  }
  const headers = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let body;
  if (options.formData) {
    // Forms with a file (the admin's product form). The browser sets the right Content-Type itself.
    body = options.formData;
  } else if (options.body) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response;
  try {
    // "/api/..." goes to the Vite dev server, which forwards it to the backend (see vite.config.js).
    response = await fetch(`/api${path}`, { method: options.method || 'GET', headers, body });
  } catch {
    throw new Error('Could not reach the server. Check that the backend is running.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong. Please try again.');
    error.status = response.status; // 401 means "not logged in", 403 "not allowed", and so on
    throw error;
  }
  return data;
}
