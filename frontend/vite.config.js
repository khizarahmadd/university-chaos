import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // The backend port is read from backend/.env, so it is set in one place only.
  const { PORT = '5000' } = loadEnv(mode, '../backend', 'PORT');
  const proxy = { '/api': { target: `http://127.0.0.1:${PORT}`, changeOrigin: true } };
  return { plugins: [react()], server: { port: 5173, proxy }, preview: { port: 4173, proxy } };
});
