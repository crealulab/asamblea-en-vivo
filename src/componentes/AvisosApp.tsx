import { useEffect, useState, useSyncExternalStore } from 'react'

import { hayVersionNueva, recargarConVersionNueva, suscribirPwa } from '../lib/pwa'

function useEnLinea(): boolean {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine)
  useEffect(() => {
    const si = () => setEnLinea(true)
    const no = () => setEnLinea(false)
    window.addEventListener('online', si)
    window.addEventListener('offline', no)
    return () => {
      window.removeEventListener('online', si)
      window.removeEventListener('offline', no)
    }
  }, [])
  return enLinea
}

/** Avisos fijos de toda la app: sin conexión y versión nueva publicada. */
export default function AvisosApp() {
  const enLinea = useEnLinea()
  const versionNueva = useSyncExternalStore(suscribirPwa, hayVersionNueva)

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 print:hidden">
      {!enLinea && (
        <p role="alert" className="pointer-events-auto rounded-xl bg-naranja px-4 py-3 font-semibold text-white shadow-lg">
          Sin conexión. El quórum y las votaciones no se actualizan hasta que vuelva internet.
        </p>
      )}
      {versionNueva && (
        <div role="status" className="pointer-events-auto flex items-center gap-3 rounded-xl bg-tinta px-4 py-3 text-crema shadow-lg">
          <span>Hay una versión nueva</span>
          <button
            type="button"
            onClick={recargarConVersionNueva}
            className="rounded-lg bg-crema px-3 py-1.5 font-semibold text-tinta hover:bg-white"
          >
            Recargar
          </button>
        </div>
      )}
    </div>
  )
}
