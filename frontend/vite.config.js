// Settings for Vite, the tool that runs the React app in development and builds it for production.
import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Which port is the backend on? We read PORT from backend/.env so you only set it in one place.
// (You can also override it for one run:  API_PORT=5050 npm run dev)
function backendPort() {
  if (process.env.API_PORT) {
    return process.env.API_PORT;
  }
  try {
    const backendEnv = fs.readFileSync(new URL('../backend/.env', import.meta.url), 'utf8');
    const match = backendEnv.match(/^PORT=(\d+)/m);
    if (match) {
      return match[1];
    }
  } catch {
    // backend/.env does not exist yet
  }
  return '5000';
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1', // use  npx vite --host 0.0.0.0  to open the shop from your phone on the same Wi-Fi
    port: 3000,
    strictPort: true,
    // The React app calls /api/...; Vite forwards those requests to the backend.
    proxy: { '/api': `http://127.0.0.1:${backendPort()}` },
  },
});
