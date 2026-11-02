import { fileURLToPath } from 'node:url'
import { defineConfig, transformWithOxc } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/Admin/UserWork/' : '/',
  plugins: [
    {
      name: 'jsx-in-js',
      enforce: 'pre',
      transform(code, id) {
        if (/\/src\/.*\.js$/.test(id)) {
          return transformWithOxc(code, `${id}x`, {
            jsx: { runtime: 'automatic' }
          })
        }
      }
    },
    react()
  ],
  resolve: {
    alias: { src: fileURLToPath(new URL('./src', import.meta.url)) }
  },
  optimizeDeps: {
    rolldownOptions: { moduleTypes: { '.js': 'jsx' } }
  },
  css: {
    preprocessorOptions: { scss: { quietDeps: true } }
  },
  server: { port: 3000, strictPort: true },
  build: { outDir: 'build' },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    include: ['tests/**/*.{test,spec}.{js,jsx}']
  }
}))
