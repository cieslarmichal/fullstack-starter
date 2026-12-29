import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // The URL is baked into the bundle, so without this check a missing variable would ship localhost to production.
  if (mode === 'production' && !loadEnv(mode, import.meta.dirname)['VITE_BACKEND_URL']) {
    throw new Error('VITE_BACKEND_URL is required for a production build');
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: { tsconfigPaths: true },
  };
});
