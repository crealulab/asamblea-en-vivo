/**
 * App instalable (PWA): registro del service worker, aviso de versión nueva e instalación.
 * El service worker solo existe en el build publicado; en `npm run dev` no se registra.
 */

/** Evento de Chrome y Edge para ofrecer la instalación con un botón propio. */
export interface EventoInstalacion extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Oyente = () => void

let eventoInstalacion: EventoInstalacion | null = null
let versionNueva: ServiceWorker | null = null
const oyentes = new Set<Oyente>()
const avisar = () => oyentes.forEach((o) => o())

export function suscribirPwa(oyente: Oyente): () => void {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

export const instalacionDisponible = () => eventoInstalacion !== null
export const hayVersionNueva = () => versionNueva !== null

/** iPhone o iPad (en iPadOS 13+ el navegador se presenta como Mac con pantalla táctil). */
export function esIOS(userAgent: string, puntosTactiles: number): boolean {
  return /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && puntosTactiles > 1)
}

/** ¿Se está usando ya como app instalada? */
export function estaInstalada(modoStandalone: boolean, iosStandalone: boolean | undefined): boolean {
  return modoStandalone || iosStandalone === true
}

export function appInstalada(): boolean {
  return estaInstalada(
    window.matchMedia('(display-mode: standalone)').matches,
    (navigator as Navigator & { standalone?: boolean }).standalone,
  )
}

export async function instalar(): Promise<boolean> {
  if (!eventoInstalacion) return false
  await eventoInstalacion.prompt()
  const { outcome } = await eventoInstalacion.userChoice
  eventoInstalacion = null
  avisar()
  return outcome === 'accepted'
}

/** Activa la versión nueva y recarga la página cuando el service worker nuevo toma el control. */
export function recargarConVersionNueva(): void {
  if (!versionNueva) {
    window.location.reload()
    return
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
  versionNueva.postMessage('activar-version-nueva')
}

function vigilarInstalando(sw: ServiceWorker | null) {
  if (!sw) return
  sw.addEventListener('statechange', () => {
    // «installed» con una versión anterior ya controlando la página = hay una versión nueva esperando.
    if (sw.state === 'installed' && navigator.serviceWorker.controller) {
      versionNueva = sw
      avisar()
    }
  })
}

/** Se llama una vez al arrancar la app. */
export function iniciarPwa(): void {
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault()
    eventoInstalacion = evento as EventoInstalacion
    avisar()
  })
  window.addEventListener('appinstalled', () => {
    eventoInstalacion = null
    avisar()
  })

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registro) => {
        if (registro.waiting && navigator.serviceWorker.controller) {
          versionNueva = registro.waiting
          avisar()
        }
        registro.addEventListener('updatefound', () => vigilarInstalando(registro.installing))
        // Comprueba si hay versión nueva cada hora y al volver a la pestaña.
        setInterval(() => void registro.update(), 60 * 60 * 1000)
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') void registro.update()
        })
      })
      .catch(() => {
        // Sin service worker la app funciona igual (solo que sin instalar ni pantalla «Sin conexión»).
      })
  })
}
