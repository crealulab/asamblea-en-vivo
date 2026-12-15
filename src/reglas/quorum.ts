import { comprobarEnteroNoNegativo, type Convocatoria, type ReglasAsociacion } from './tipos'

export interface DatosQuorum {
  /** Socios del censo con derecho a voto. */
  censoConDerecho: number
  /** Socios con derecho a voto que están en la sala. */
  presentes: number
  /** Socios con derecho a voto ausentes que han delegado en alguien presente. */
  representados: number
  convocatoria: Convocatoria
  reglas: ReglasAsociacion
}

export interface ResultadoQuorum {
  /** Presentes más representados: lo que cuenta para el quórum. */
  computables: number
  /** Cuántos hacen falta en esta convocatoria. */
  necesarios: number
  /** Cuántos faltan para alcanzarlo (0 si ya se alcanza). */
  faltan: number
  alcanzado: boolean
}

/**
 * Calcula si la asamblea queda válidamente constituida.
 * Los socios sin derecho a voto no se pasan aquí: asisten, pero no cuentan.
 */
export function calcularQuorum(datos: DatosQuorum): ResultadoQuorum {
  const { censoConDerecho, presentes, representados, convocatoria, reglas } = datos
  comprobarEnteroNoNegativo(censoConDerecho, 'El censo con derecho a voto')
  comprobarEnteroNoNegativo(presentes, 'Los presentes')
  comprobarEnteroNoNegativo(representados, 'Los representados')

  const computables = presentes + representados
  if (computables > censoConDerecho) {
    throw new RangeError(
      `Presentes y representados (${computables}) no pueden superar el censo con derecho a voto (${censoConDerecho})`,
    )
  }

  let necesarios: number
  if (convocatoria === 'primera') {
    const { numerador, denominador } = reglas.quorumPrimera
    // Redondeo hacia arriba con enteros: con 20 socios y 1/3 hacen falta 7, no 6,67.
    necesarios = Math.ceil((censoConDerecho * numerador) / denominador)
  } else {
    necesarios = reglas.quorumSegundaMinimo
  }
  // Nunca se constituye una asamblea sin nadie.
  necesarios = Math.max(necesarios, 1)

  return {
    computables,
    necesarios,
    faltan: Math.max(necesarios - computables, 0),
    alcanzado: computables >= necesarios,
  }
}
