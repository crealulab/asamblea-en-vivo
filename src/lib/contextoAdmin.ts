import { useOutletContext } from 'react-router'

import type { FilaAsociacion } from './asociacion'

/** Lo que la plantilla de /admin comparte con sus pantallas hijas. */
export interface ContextoAdmin {
  asociacion: FilaAsociacion
  /** Vuelve a leer la asociación de la base de datos (tras guardar cambios). */
  recargarAsociacion: () => Promise<void>
}

export function useContextoAdmin(): ContextoAdmin {
  return useOutletContext<ContextoAdmin>()
}
