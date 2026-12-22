import type { ReglasAsociacion } from '../reglas'

/**
 * Fila de la tabla «asociaciones» tal y como llega de Supabase
 * (los nombres de columna van en snake_case, como en la migración SQL).
 */
export interface FilaAsociacion {
  id: string
  nombre: string
  cif: string | null
  tema: string
  logo_url: string | null
  es_demo: boolean
  quorum_primera_num: number
  quorum_primera_den: number
  quorum_segunda_minimo: number
  max_delegaciones: number
  dias_antelacion: number
  minutos_entre_convocatorias: number
  /** Minutos por intervención en el turno de palabra (hito 18). */
  minutos_intervencion: number
  /** Si los socios pueden delegar su voto desde el móvil, con su código. */
  delegacion_movil: boolean
}

/** Columnas que pedimos a Supabase (evita traer de más). */
export const COLUMNAS_ASOCIACION =
  'id, nombre, cif, tema, logo_url, es_demo, quorum_primera_num, quorum_primera_den, quorum_segunda_minimo, max_delegaciones, dias_antelacion, minutos_entre_convocatorias, minutos_intervencion, delegacion_movil'

/** De la fila de la base de datos al formato del motor de reglas. */
export function filaAReglas(fila: FilaAsociacion): ReglasAsociacion {
  return {
    quorumPrimera: { numerador: fila.quorum_primera_num, denominador: fila.quorum_primera_den },
    quorumSegundaMinimo: fila.quorum_segunda_minimo,
    maxDelegaciones: fila.max_delegaciones,
    diasAntelacionConvocatoria: fila.dias_antelacion,
    minutosEntreConvocatorias: fila.minutos_entre_convocatorias,
  }
}

/** Del motor de reglas a las columnas que se actualizan en la base de datos. */
export function reglasAFila(reglas: ReglasAsociacion) {
  return {
    quorum_primera_num: reglas.quorumPrimera.numerador,
    quorum_primera_den: reglas.quorumPrimera.denominador,
    quorum_segunda_minimo: reglas.quorumSegundaMinimo,
    max_delegaciones: reglas.maxDelegaciones,
    dias_antelacion: reglas.diasAntelacionConvocatoria,
    minutos_entre_convocatorias: reglas.minutosEntreConvocatorias,
  }
}
