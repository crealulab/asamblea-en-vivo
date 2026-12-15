import { comprobarEnteroNoNegativo, type Materia, type TipoMayoria } from './tipos'

/** Materias que la LO 1/2002 (art. 12.d) reserva a la mayoría cualificada. */
const MATERIAS_CUALIFICADAS: readonly Materia[] = ['estatutos', 'disolucion', 'bienes', 'remuneracion']

/** Propone el tipo de mayoría según la materia del punto. La secretaría puede cambiarlo si los estatutos lo exigen. */
export function mayoriaSugerida(materia: Materia): TipoMayoria {
  return MATERIAS_CUALIFICADAS.includes(materia) ? 'cualificada' : 'simple'
}

export interface DatosVotacion {
  si: number
  no: number
  abstencion: number
  /** Presentes y representados con derecho a voto al cerrar la votación. */
  presentesYRepresentados: number
  tipo: TipoMayoria
}

export interface ResultadoVotacion {
  aprobado: boolean
  /** Votos a favor que hacían falta como mínimo. */
  votosNecesarios: number
  /** Personas que no votaron, aunque podían. */
  sinVotar: number
  /** Frase lista para el panel y el acta. */
  explicacion: string
}

/**
 * Decide si un acuerdo se aprueba.
 * - Simple: más votos a favor que en contra. Las abstenciones no cuentan.
 * - Cualificada: votos a favor por encima de la mitad de presentes y representados.
 *   Aquí abstenciones y quien no vota cuentan en la práctica como «no a favor».
 */
export function resolverVotacion(datos: DatosVotacion): ResultadoVotacion {
  const { si, no, abstencion, presentesYRepresentados, tipo } = datos
  comprobarEnteroNoNegativo(si, 'Los votos a favor')
  comprobarEnteroNoNegativo(no, 'Los votos en contra')
  comprobarEnteroNoNegativo(abstencion, 'Las abstenciones')
  comprobarEnteroNoNegativo(presentesYRepresentados, 'Los presentes y representados')

  const emitidos = si + no + abstencion
  if (emitidos > presentesYRepresentados) {
    throw new RangeError(
      `Hay más votos (${emitidos}) que presentes y representados (${presentesYRepresentados})`,
    )
  }
  const sinVotar = presentesYRepresentados - emitidos

  if (tipo === 'simple') {
    const votosNecesarios = no + 1
    const aprobado = si > no
    const explicacion = aprobado
      ? `Aprobado por mayoría simple: ${si} a favor frente a ${no} en contra.`
      : si === no
        ? `Rechazado: empate a ${si} entre votos a favor y en contra.`
        : `Rechazado: ${si} a favor frente a ${no} en contra.`
    return { aprobado, votosNecesarios, sinVotar, explicacion }
  }

  // Más de la mitad: con 20 hacen falta 11; con 21, también 11.
  const votosNecesarios = Math.floor(presentesYRepresentados / 2) + 1
  const aprobado = si * 2 > presentesYRepresentados
  const explicacion = aprobado
    ? `Aprobado por mayoría cualificada: ${si} a favor de ${presentesYRepresentados} presentes y representados (hacían falta ${votosNecesarios}).`
    : `Rechazado: la mayoría cualificada exige ${votosNecesarios} votos a favor de ${presentesYRepresentados} presentes y representados, y hubo ${si}.`
  return { aprobado, votosNecesarios, sinVotar, explicacion }
}
