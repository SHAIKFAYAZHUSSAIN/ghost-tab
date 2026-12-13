import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(__dirname, 'web'),
  publicDir: false,
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        { src: resolve(__dirname, 'media/ghost_tab_demo_30s.mp4').replace(/\\/g, '/'), dest: '.' },
        { src: resolve(__dirname, 'releases/ghost-tab-extension.zip').replace(/\\/g, '/'), dest: '.' },
        { src: resolve(__dirname, 'public/icons/*').replace(/\\/g, '/'), dest: 'icons' }
      ]
    })
  ],
  build: {
    outDir: resolve(__dirname, 'dist-web'),
    emptyOutDir: true
  }
});
