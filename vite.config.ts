import { defineConfig } from 'vite';

export default defineConfig({
  // 相对路径配置，确保可直接部署于 GitHub Pages 子路径与 Cloudflare Pages
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
});
