import { defineConfig } from 'vite';

// Base relativa: el mismo build sirve en localhost y en GitHub Pages (/fusion-megas/).
export default defineConfig({
  base: './',
  server: { port: 5390, strictPort: true },
});
