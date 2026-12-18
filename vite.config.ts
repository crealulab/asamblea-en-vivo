import { readFileSync } from 'node:fs'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Genera dist/sw.js (app instalable) a partir de pwa/sw-plantilla.js: le pone una versión nueva en
 * cada build, para que el navegador detecte que hay una versión nueva, y la lista de archivos de la app.
 */
function serviceWorker(): Plugin {
  return {
    name: 'asamblea-service-worker',
    apply: 'build',
    generateBundle(_opciones, bundle) {
      const archivos = Object.keys(bundle)
        // JS y CSS de la app y la tipografía en alfabeto latino (las demás se piden solo si hacen falta).
        .filter((nombre) => /\.(js|css)$/.test(nombre) || /inter-latin(-ext)?-wght.*\.woff2$/.test(nombre))
        .map((nombre) => `/${nombre}`)
      const estructura = ['/sin-conexion.html', '/manifest.webmanifest', '/iconos/icono-192.png', '/iconos/icono-512.png', ...archivos]
      const plantilla = readFileSync('pwa/sw-plantilla.js', 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: plantilla
          .replace('__VERSION__', new Date().toISOString())
          .replace('__ESTRUCTURA__', JSON.stringify(estructura, null, 2)),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/react-router/')
          ) return 'react'
          return undefined
        },
      },
    },
  },
})
