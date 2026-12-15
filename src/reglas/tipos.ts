/**
 * Tipos y reglas por defecto del motor de quórum y mayorías.
 *
 * Los valores por defecto son los del artículo 12 de la Ley Orgánica 1/2002,
 * que solo se aplican si los estatutos de la asociación no dicen otra cosa.
 * Por eso cada asociación puede cambiarlos.
 */

/** Fracción, por ejemplo 1/3. Se usan enteros para no arrastrar decimales. */
export interface Fraccion {
  numerador: number
  denominador: number
}

export type Convocatoria = 'primera' | 'segunda'

export type TipoMayoria = 'simple' | 'cualificada'

/** Materia de un punto del orden del día. Las cuatro últimas exigen mayoría cualificada según la LO 1/2002. */
export type Materia = 'ordinaria' | 'estatutos' | 'disolucion' | 'bienes' | 'remuneracion'

export interface ReglasAsociacion {
  /** Parte del censo con derecho a voto que debe estar presente o representada en primera convocatoria. */
  quorumPrimera: Fraccion
  /** Mínimo de personas presentes o representadas en segunda convocatoria (la ley dice «cualquier número»). */
  quorumSegundaMinimo: number
  /** Cuántos socios puede representar, como máximo, una misma persona. */
  maxDelegaciones: number
  /** Días mínimos entre el envío de la convocatoria y la reunión. */
  diasAntelacionConvocatoria: number
  /** Minutos mínimos entre la primera y la segunda convocatoria. */
  minutosEntreConvocatorias: number
}

export const REGLAS_LO_1_2002: ReglasAsociacion = {
  quorumPrimera: { numerador: 1, denominador: 3 },
  quorumSegundaMinimo: 1,
  maxDelegaciones: 2,
  diasAntelacionConvocatoria: 15,
  minutosEntreConvocatorias: 30,
}

/** Lanza un error si el valor no es un entero mayor o igual que cero. */
export function comprobarEnteroNoNegativo(valor: number, nombre: string): void {
  if (!Number.isInteger(valor) || valor < 0) {
    throw new RangeError(`${nombre} debe ser un número entero mayor o igual que 0 (recibido: ${valor})`)
  }
}
