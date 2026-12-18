/**
 * Modo ensayo (hito 18): socios simulados para practicar la demo sin 20 móviles.
 * Solo en la asociación de demostración; la base de datos lo comprueba en cada llamada.
 */

export type AccionEnsayo = 'simular_llegada' | 'simular_delegacion' | 'simular_voto' | 'simular_peticion_palabra'

/** ¿Hay datos simulados en esta asamblea? Entonces se muestra «MODO ENSAYO · datos simulados». */
export function hayEnsayo(asistentes: { simulado?: boolean }[]): boolean {
  return asistentes.some((a) => a.simulado === true)
}

/** Pausa entre un paso y el siguiente: entre 1 y 2 segundos, para que se vea llegar a cada uno. */
export function pausaAleatoria(azar: number = Math.random()): number {
  return 1000 + Math.round(azar * 1000)
}

export function mensajeEnsayo(error: string): string {
  switch (error) {
    case 'sin_permiso':
      return 'El modo ensayo solo funciona en la asociación de demostración.'
    case 'sin_candidatos':
      return 'Ya no quedan socios para simular este paso.'
    case 'votacion_abierta':
      return 'Con una votación abierta no se pueden registrar delegaciones.'
    case 'votacion_cerrada':
      return 'No hay ninguna votación abierta.'
    case 'estado_no_valido':
      return 'Abre primero el registro de asistencia.'
    case 'asamblea_no_iniciada':
      return 'La asamblea tiene que estar en curso.'
    case 'limite':
      return 'Se ha alcanzado el límite de delegaciones.'
    default:
      return 'No se ha podido simular este paso.'
  }
}

/** Repite una acción con pausas hasta hacer «veces» o hasta que la base de datos diga que no quedan candidatos. */
export async function repetirConPausas(
  paso: () => Promise<{ ok: boolean; error?: string }>,
  veces: number,
  opciones: { pausa?: () => number; seguir?: () => boolean; esperar?: (ms: number) => Promise<void> } = {},
): Promise<{ hechos: number; error?: string }> {
  const esperar = opciones.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  let hechos = 0
  for (let i = 0; i < veces; i++) {
    if (opciones.seguir && !opciones.seguir()) break
    const r = await paso()
    if (!r.ok) return { hechos, error: r.error ?? '' }
    hechos++
    if (i < veces - 1) await esperar((opciones.pausa ?? pausaAleatoria)())
  }
  return { hechos }
}
