let contador = 0

/**
 * Nombre único para un canal de Realtime. Si dos componentes de la misma pantalla se suscriben
 * a la misma tabla con el mismo nombre de canal, Supabase reutiliza el canal ya suscrito y falla
 * («cannot add postgres_changes callbacks … after subscribe()»).
 */
export function nombreCanal(base: string): string {
  contador += 1
  return `${base}-${contador}`
}
