import { useState, useSyncExternalStore } from 'react'

import { appInstalada, esIOS, instalacionDisponible, instalar, suscribirPwa } from '../lib/pwa'

/**
 * «Instalar la app» en la cabecera de la secretaría. Chrome y Edge: botón con su diálogo.
 * iPhone y iPad: instrucciones (Safari no tiene diálogo). Ya instalada u otro navegador: no se muestra.
 */
export default function BotonInstalar() {
  const disponible = useSyncExternalStore(suscribirPwa, instalacionDisponible)
  const [verAyudaIOS, setVerAyudaIOS] = useState(false)
  const ios = esIOS(navigator.userAgent, navigator.maxTouchPoints)

  if (appInstalada() || (!disponible && !ios)) return null

  const clase = 'rounded-lg border border-crema/40 px-3 py-2 text-sm font-semibold text-crema hover:bg-crema/10'

  if (disponible) {
    return (
      <button type="button" onClick={() => void instalar()} className={clase}>
        Instalar la app
      </button>
    )
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setVerAyudaIOS((v) => !v)} aria-expanded={verAyudaIOS} className={clase}>
        Instalar la app
      </button>
      {verAyudaIOS && (
        <p role="note" className="absolute right-0 top-12 z-40 w-64 rounded-xl bg-white p-4 text-sm text-tinta shadow-lg ring-1 ring-tinta/10">
          En Safari, pulsa <strong>Compartir</strong> (el cuadrado con la flecha) y elige <strong>Añadir a pantalla de inicio</strong>.
        </p>
      )}
    </div>
  )
}
