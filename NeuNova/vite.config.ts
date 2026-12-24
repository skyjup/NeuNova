import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const project = createHash('sha256')
  .update(fileURLToPath(new URL('./', import.meta.url)).toLowerCase())
  .digest('hex')
  .slice(0, 16);
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'neunova-readiness',
      configureServer(server) {
        server.middlewares.use('/__neunova_health', (_request, response) => {
          response.setHeader('Content-Type', 'application/json');
          response.end(JSON.stringify({ app: 'NeuNova', version: '0.1.0-alpha.3', project }));
        });
      },
    },
  ],
  server: { host: '0.0.0.0', port: 5173, strictPort: true, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, strictPort: true, allowedHosts: true },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 750 },
});
