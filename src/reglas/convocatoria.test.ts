import { describe, expect, it } from 'vitest'

import { avisoAntelacion, diasDeAntelacion, horaMinimaSegunda, puedePasarASegunda } from './convocatoria'
import { REGLAS_LO_1_2002 } from './tipos'

const reglas = REGLAS_LO_1_2002

describe('antelación de la convocatoria (15 días)', () => {
  it('cuenta días naturales', () => {
    expect(diasDeAntelacion(new Date(2027, 0, 1), new Date(2027, 0, 16))).toBe(15)
  })

  it('15 días es suficiente', () => {
    expect(avisoAntelacion(new Date(2027, 0, 1, 20), new Date(2027, 0, 16, 9), reglas)).toBeNull()
  })

  it('14 días genera un aviso', () => {
    expect(avisoAntelacion(new Date(2027, 0, 2), new Date(2027, 0, 16), reglas)).toContain('14 días')
  })

  it('funciona al cruzar el cambio de hora de marzo', () => {
    expect(diasDeAntelacion(new Date(2027, 2, 20), new Date(2027, 3, 4))).toBe(15)
  })
})

describe('paso a segunda convocatoria', () => {
  const primera = new Date(2027, 0, 16, 18, 0)

  it('la segunda es 30 minutos después por defecto', () => {
    expect(horaMinimaSegunda(primera, reglas)).toEqual(new Date(2027, 0, 16, 18, 30))
  })

  it('no se puede pasar antes de tiempo, sí a la hora', () => {
    expect(puedePasarASegunda(primera, new Date(2027, 0, 16, 18, 29), reglas)).toBe(false)
    expect(puedePasarASegunda(primera, new Date(2027, 0, 16, 18, 30), reglas)).toBe(true)
  })
})
