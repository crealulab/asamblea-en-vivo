import { describe, expect, it } from 'vitest'

import { REGLAS_LO_1_2002 } from '../reglas'
import { filaAReglas, reglasAFila, type FilaAsociacion } from './asociacion'

const fila: FilaAsociacion = {
  id: '00000000-0000-4000-8000-000000000001',
  nombre: 'Asociación Vecinal El Olivar (ficticia)',
  cif: 'G00000000',
  tema: 'crealu',
  logo_url: null,
  es_demo: true,
  quorum_primera_num: 1,
  quorum_primera_den: 3,
  quorum_segunda_minimo: 1,
  max_delegaciones: 2,
  dias_antelacion: 15,
  minutos_entre_convocatorias: 30,
  minutos_intervencion: 3,
  delegacion_movil: false,
}

describe('conversión entre la base de datos y el motor de reglas', () => {
  it('la fila por defecto equivale a las reglas de la ley', () => {
    expect(filaAReglas(fila)).toEqual(REGLAS_LO_1_2002)
  })

  it('ida y vuelta conserva todos los valores', () => {
    const reglas = filaAReglas({ ...fila, quorum_primera_num: 2, quorum_primera_den: 5, max_delegaciones: 0 })
    expect(filaAReglas({ ...fila, ...reglasAFila(reglas) })).toEqual(reglas)
  })

  it('solo actualiza columnas de reglas, nunca el nombre ni el CIF', () => {
    expect(Object.keys(reglasAFila(REGLAS_LO_1_2002))).not.toContain('nombre')
    expect(Object.keys(reglasAFila(REGLAS_LO_1_2002))).not.toContain('cif')
  })
})
