import compiled from '@compiled/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [compiled({ importReact: false, sortOnlyCompiledCss: true }), react()],
  server: { port: 5174, proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:3000' } },
});
