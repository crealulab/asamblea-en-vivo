import { describe, expect, it } from 'vitest'

import { REGLAS_LO_1_2002 } from '../reglas'
import type { Asistente, Delegacion } from './asistencia'
import { mensajeDelegacion, motivoEnSala, nombreAsistente, puedenDelegar, puedenRepresentar, representadosPor } from './delegacion'

const persona = (id: string, derecho_voto: boolean, presente: boolean): Asistente => ({
  id,
  derecho_voto,
  presente,
  llegada_en: null,
  auth_uid: null,
  simulado: false,
  socios: { numero_socio: id, nombre: 'Socio', apellidos: id },
})
const delega = (representado: string, representante: string): Delegacion => ({
  id: `${representado}-${representante}`,
  representado_id: representado,
  representante_id: representante,
})

// a y b presentes con voto; c, d, e ausentes con voto; f presente sin voto.
const sala = [persona('a', true, true), persona('b', true, true), persona('c', true, false), persona('d', true, false), persona('e', true, false), persona('f', false, true)]

describe('listas de la pantalla de delegaciones', () => {
  it('pueden delegar los ausentes con voto que no han delegado', () => {
    expect(puedenDelegar(sala, [delega('c', 'a')]).map((p) => p.id)).toEqual(['d', 'e'])
  })
  it('pueden representar los presentes con voto', () => {
    expect(puedenRepresentar(sala, []).map((p) => p.id)).toEqual(['a', 'b'])
  })
  it('cuenta los representados de cada uno', () => {
    expect(representadosPor([delega('c', 'a'), delega('d', 'a'), delega('e', 'b')]).get('a')).toBe(2)
  })
  it('nombre legible para los desplegables', () => {
    expect(nombreAsistente(sala[0])).toBe('a · Socio a')
  })
})

describe('motivoEnSala', () => {
  it('acepta hasta el límite (2 por defecto) y rechaza la siguiente', () => {
    expect(motivoEnSala('c', 'a', sala, [], REGLAS_LO_1_2002)).toBeNull()
    expect(motivoEnSala('e', 'a', sala, [delega('c', 'a'), delega('d', 'a')], REGLAS_LO_1_2002)).toBe(
      'El representante ya alcanza el límite de 2 representados.',
    )
  })
  it('rechaza representantes sin voto y socios que ya están en la sala', () => {
    expect(motivoEnSala('c', 'f', sala, [], REGLAS_LO_1_2002)).toBe('El representante no tiene derecho a voto.')
    expect(motivoEnSala('b', 'a', sala, [], REGLAS_LO_1_2002)).toBe('El socio que delega está presente: debe votar él mismo.')
  })
  it('pide elegir a las dos personas', () => {
    expect(motivoEnSala('', 'a', sala, [], REGLAS_LO_1_2002)).toBe('Elige quién delega y quién le representa.')
  })
})

describe('mensajeDelegacion', () => {
  it('traduce los errores de la base de datos', () => {
    expect(mensajeDelegacion('limite', 3)).toBe('El representante ya alcanza el límite de 3 representados.')
    expect(mensajeDelegacion('falta_autorizacion')).toMatch(/autorización por escrito/)
    expect(mensajeDelegacion('desconocido')).toBe('No se ha podido guardar. Inténtalo otra vez.')
  })
})
