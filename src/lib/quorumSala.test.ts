import { describe, expect, it } from 'vitest'

import { REGLAS_LO_1_2002 } from '../reglas'
import type { Asistente, Delegacion } from './asistencia'
import { fechaHora, horaSegundaEfectiva, quorumDeLaSala, textoQuorum } from './quorumSala'

let n = 0
const socio = (derecho_voto: boolean, presente: boolean): Asistente => ({
  id: `p${++n}`,
  derecho_voto,
  presente,
  llegada_en: null,
  auth_uid: null,
  simulado: false,
  socios: null,
})
const delega = (representado: Asistente, representante: Asistente): Delegacion => ({
  id: `d${++n}`,
  representado_id: representado.id,
  representante_id: representante.id,
})

describe('quorumDeLaSala', () => {
  // 9 con voto (3 presentes) + 1 sin voto presente.
  const presentes = [socio(true, true), socio(true, true), socio(true, true)]
  const ausentes = Array.from({ length: 6 }, () => socio(true, false))
  const sinVoto = socio(false, true)
  const sala = [...presentes, ...ausentes, sinVoto]

  it('cuenta solo a quien tiene voto y aplica un tercio en primera', () => {
    const q = quorumDeLaSala(sala, [], 'primera', REGLAS_LO_1_2002)
    expect(q).toMatchObject({ censoConDerecho: 9, presentes: 3, representados: 0, necesarios: 3, alcanzado: true })
  })

  it('suma representados solo si el representante está presente', () => {
    const delegaciones = [delega(ausentes[0], presentes[0]), delega(ausentes[1], ausentes[2]), delega(presentes[1], presentes[2])]
    const q = quorumDeLaSala(sala, delegaciones, 'primera', REGLAS_LO_1_2002)
    // Cuenta la primera; la segunda no (representante ausente); la tercera no (el representado ya está).
    expect(q.representados).toBe(1)
    expect(q.computables).toBe(4)
  })

  it('en segunda convocatoria basta el mínimo configurado', () => {
    const vacia = [socio(true, false), socio(true, false), socio(true, true)]
    expect(quorumDeLaSala(vacia, [], 'primera', REGLAS_LO_1_2002).alcanzado).toBe(true)
    const q = quorumDeLaSala([socio(true, false), socio(true, false), socio(true, false)], [], 'segunda', REGLAS_LO_1_2002)
    expect(q).toMatchObject({ necesarios: 1, faltan: 1, alcanzado: false })
    expect(textoQuorum(q)).toBe('Faltan 1 para el quórum en segunda convocatoria')
  })
})

describe('horas de convocatoria', () => {
  it('convierte fecha y hora de la base de datos a hora local', () => {
    expect(fechaHora('2027-03-20', '18:00:00')).toEqual(new Date(2027, 2, 20, 18, 0))
  })

  it('la segunda nunca es antes del margen mínimo entre convocatorias', () => {
    expect(horaSegundaEfectiva('2027-03-20', '18:00:00', '18:30:00', REGLAS_LO_1_2002)).toEqual(new Date(2027, 2, 20, 18, 30))
    const reglas = { ...REGLAS_LO_1_2002, minutosEntreConvocatorias: 45 }
    expect(horaSegundaEfectiva('2027-03-20', '18:00:00', '18:30:00', reglas)).toEqual(new Date(2027, 2, 20, 18, 45))
  })
})
