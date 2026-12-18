/** Utilidades de la animación de resultados (hito 18). Funciones puras, con tests. */

/** Porcentaje (0-100) de cada opción sobre los votos emitidos. */
export function porcentajes(si: number, no: number, abstencion: number): { si: number; no: number; abstencion: number } {
  const total = si + no + abstencion
  if (total === 0) return { si: 0, no: 0, abstencion: 0 }
  return { si: (si * 100) / total, no: (no * 100) / total, abstencion: (abstencion * 100) / total }
}

/** Curva de frenado suave (rápido al principio, despacio al final). */
export function frenado(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return 1 - Math.pow(1 - x, 3)
}

/** Valor del contador en el instante «transcurrido» de una animación de «duracion» ms. Siempre entero. */
export function valorContador(objetivo: number, transcurrido: number, duracion: number): number {
  if (duracion <= 0) return objetivo
  return Math.round(objetivo * frenado(transcurrido / duracion))
}

/** Canal entre la sala y la pantalla proyectada (misma app y mismo navegador). */
export const CANAL_PROYECCION = 'asamblea-proyeccion'

export interface MensajeProyeccion {
  tipo: 'repetir-animacion'
  asambleaId: string
}

export function prefiereMenosMovimiento(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}
