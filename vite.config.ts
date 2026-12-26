import { defineConfig } from 'vitest/config'
export default defineConfig({
  base: './',
  build: {
    rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom/client'] } } },
  },
  test: { include: ['tests/*.test.ts'] },
})
