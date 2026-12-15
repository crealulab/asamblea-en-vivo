import type { ReglasAsociacion } from './tipos'

const MS_DIA = 24 * 60 * 60 * 1000

/** Días naturales completos entre el envío de la convocatoria y la fecha de la reunión. */
export function diasDeAntelacion(envio: Date, reunion: Date): number {
  const inicio = Date.UTC(envio.getFullYear(), envio.getMonth(), envio.getDate())
  const fin = Date.UTC(reunion.getFullYear(), reunion.getMonth(), reunion.getDate())
  return Math.round((fin - inicio) / MS_DIA)
}

/** Aviso si la convocatoria no respeta la antelación mínima; null si está bien. */
export function avisoAntelacion(envio: Date, reunion: Date, reglas: ReglasAsociacion): string | null {
  const dias = diasDeAntelacion(envio, reunion)
  if (dias >= reglas.diasAntelacionConvocatoria) return null
  return `La convocatoria se envía con ${dias} días de antelación y se exigen al menos ${reglas.diasAntelacionConvocatoria}.`
}

/** Hora mínima de la segunda convocatoria a partir de la primera. */
export function horaMinimaSegunda(primera: Date, reglas: ReglasAsociacion): Date {
  return new Date(primera.getTime() + reglas.minutosEntreConvocatorias * 60 * 1000)
}

/** La secretaría solo puede pasar a segunda convocatoria cuando llega su hora. */
export function puedePasarASegunda(primera: Date, ahora: Date, reglas: ReglasAsociacion): boolean {
  return ahora.getTime() >= horaMinimaSegunda(primera, reglas).getTime()
}
