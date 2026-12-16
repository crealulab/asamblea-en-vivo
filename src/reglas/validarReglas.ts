import { REGLAS_LO_1_2002, type ReglasAsociacion } from './tipos'

/** Nombre de cada campo del formulario de reglas. */
export type CampoReglas =
  | 'quorumPrimeraNumerador'
  | 'quorumPrimeraDenominador'
  | 'quorumSegundaMinimo'
  | 'maxDelegaciones'
  | 'diasAntelacionConvocatoria'
  | 'minutosEntreConvocatorias'

export interface ResultadoValidacion {
  /** Errores que impiden guardar, por campo. */
  errores: Partial<Record<CampoReglas, string>>
  /** Avisos que no impiden guardar: la regla se aparta de la ley y debe estar en los estatutos. */
  avisos: string[]
  valido: boolean
}

/** Límites razonables para evitar errores de tecleo (un 0 de más). */
export const LIMITES = {
  denominadorMaximo: 100,
  quorumSegundaMaximo: 10000,
  delegacionesMaximo: 50,
  diasMaximo: 365,
  minutosMaximo: 24 * 60,
} as const

function entero(valor: number): boolean {
  return Number.isInteger(valor)
}

/**
 * Comprueba las reglas antes de guardarlas.
 * Errores: valores imposibles (la base de datos también los rechazaría).
 * Avisos: valores válidos pero distintos de la LO 1/2002, que solo se pueden usar si los estatutos lo dicen.
 */
export function validarReglas(reglas: ReglasAsociacion): ResultadoValidacion {
  const errores: ResultadoValidacion['errores'] = {}
  const avisos: string[] = []
  const { numerador, denominador } = reglas.quorumPrimera

  if (!entero(numerador) || numerador < 1) {
    errores.quorumPrimeraNumerador = 'Pon un número entero de 1 en adelante.'
  }
  if (!entero(denominador) || denominador < 1 || denominador > LIMITES.denominadorMaximo) {
    errores.quorumPrimeraDenominador = `Pon un número entero entre 1 y ${LIMITES.denominadorMaximo}.`
  } else if (entero(numerador) && numerador > denominador) {
    errores.quorumPrimeraNumerador = 'La parte no puede ser mayor que el total (más del 100 % del censo).'
  }
  if (!entero(reglas.quorumSegundaMinimo) || reglas.quorumSegundaMinimo < 1 || reglas.quorumSegundaMinimo > LIMITES.quorumSegundaMaximo) {
    errores.quorumSegundaMinimo = 'Pon un número entero de 1 en adelante: una asamblea necesita al menos a una persona.'
  }
  if (!entero(reglas.maxDelegaciones) || reglas.maxDelegaciones < 0 || reglas.maxDelegaciones > LIMITES.delegacionesMaximo) {
    errores.maxDelegaciones = `Pon un número entero entre 0 (no se permite delegar) y ${LIMITES.delegacionesMaximo}.`
  }
  if (
    !entero(reglas.diasAntelacionConvocatoria) ||
    reglas.diasAntelacionConvocatoria < 0 ||
    reglas.diasAntelacionConvocatoria > LIMITES.diasMaximo
  ) {
    errores.diasAntelacionConvocatoria = `Pon un número entero de días entre 0 y ${LIMITES.diasMaximo}.`
  }
  if (
    !entero(reglas.minutosEntreConvocatorias) ||
    reglas.minutosEntreConvocatorias < 0 ||
    reglas.minutosEntreConvocatorias > LIMITES.minutosMaximo
  ) {
    errores.minutosEntreConvocatorias = `Pon un número entero de minutos entre 0 y ${LIMITES.minutosMaximo}.`
  }

  const valido = Object.keys(errores).length === 0

  if (valido) {
    const ley = REGLAS_LO_1_2002
    // Comparar fracciones sin decimales: a/b < c/d  ⇔  a·d < c·b
    if (numerador * ley.quorumPrimera.denominador < ley.quorumPrimera.numerador * denominador) {
      avisos.push(
        `El quórum en primera convocatoria (${numerador}/${denominador}) es menor que el tercio que fija la ley. Solo es válido si así lo dicen vuestros estatutos.`,
      )
    }
    if (reglas.diasAntelacionConvocatoria < ley.diasAntelacionConvocatoria) {
      avisos.push(
        `La ley pide ${ley.diasAntelacionConvocatoria} días de antelación entre la convocatoria y la reunión; habéis puesto ${reglas.diasAntelacionConvocatoria}. Comprobad que vuestros estatutos lo permiten.`,
      )
    }
    if (reglas.minutosEntreConvocatorias < ley.minutosEntreConvocatorias) {
      avisos.push(
        `Con menos de ${ley.minutosEntreConvocatorias} minutos entre la primera y la segunda convocatoria, revisad que vuestros estatutos lo admiten.`,
      )
    }
  }

  return { errores, avisos, valido }
}
