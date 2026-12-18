/* Service worker de Asamblea en vivo. Lo genera el build (vite.config.ts) a partir de esta plantilla.
 *
 * Solo guarda la ESTRUCTURA de la app (HTML, JS, CSS, iconos) para que abra rápido.
 * NUNCA guarda respuestas de Supabase ni de /.netlify/functions: el quórum, los votos y las actas
 * se piden siempre en directo. Sin conexión, las páginas muestran /sin-conexion.html.
 */
const VERSION = '__VERSION__'
const CACHE = `asamblea-${VERSION}`
const ESTRUCTURA = __ESTRUCTURA__

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ESTRUCTURA)))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c.startsWith('asamblea-') && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  )
})

// La página pide activar la versión nueva cuando la persona pulsa «Recargar».
self.addEventListener('message', (evento) => {
  if (evento.data === 'activar-version-nueva') self.skipWaiting()
})

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request
  if (peticion.method !== 'GET') return
  const url = new URL(peticion.url)
  // Otros dominios (Supabase, fuentes externas…) y funciones: siempre a la red, sin tocar.
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/.netlify/')) return

  // Navegación: siempre la versión de la red; sin red, la pantalla «Sin conexión».
  if (peticion.mode === 'navigate') {
    evento.respondWith(fetch(peticion).catch(() => caches.match('/sin-conexion.html')))
    return
  }

  // Archivos de la app con huella en el nombre (/assets/…) e iconos: primero la caché.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/iconos/')) {
    evento.respondWith(
      caches.match(peticion).then(
        (guardada) =>
          guardada ??
          fetch(peticion).then((respuesta) => {
            if (respuesta.ok) {
              const copia = respuesta.clone()
              void caches.open(CACHE).then((cache) => cache.put(peticion, copia))
            }
            return respuesta
          }),
      ),
    )
  }
})
