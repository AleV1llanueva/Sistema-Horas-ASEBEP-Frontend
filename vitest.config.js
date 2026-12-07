import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

/*
 * `src/services` se prueba en Node (fetch/Response nativos de Node 20+),
 * con fetch simulado. Los componentes necesitan DOM, así que se ejecutan
 * en jsdom.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'servicios',
          environment: 'node',
          include: [
            'src/services/**/*.test.js',
            'src/utils/**/*.test.js',
            'src/config/**/*.test.js',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'paginas',
          environment: 'jsdom',
          include: [
            'src/pages/**/*.test.jsx',
            'src/components/**/*.test.jsx',
            'src/admin/**/*.test.jsx',
          ],
        },
      },
    ],
  },
})
