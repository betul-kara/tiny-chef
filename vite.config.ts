import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    watch: {
      ignored: ['**/.vs/**'],
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
