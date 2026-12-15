import { describe, expect, it } from 'vitest'

import { calcularQuorum } from './quorum'
import { REGLAS_LO_1_2002, type ReglasAsociacion } from './tipos'

const reglas = REGLAS_LO_1_2002

describe('calcularQuorum en primera convocatoria (un tercio)', () => {
  it('con 20 socios hacen falta 7 (6,67 redondeado hacia arriba)', () => {
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 6, representados: 0, convocatoria: 'primera', reglas })
    expect(r.necesarios).toBe(7)
    expect(r.alcanzado).toBe(false)
    expect(r.faltan).toBe(1)
  })

  it('los representados cuentan igual que los presentes', () => {
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 5, representados: 2, convocatoria: 'primera', reglas })
    expect(r.computables).toBe(7)
    expect(r.alcanzado).toBe(true)
    expect(r.faltan).toBe(0)
  })

  it('con un censo divisible exacto basta con el tercio justo', () => {
    const r = calcularQuorum({ censoConDerecho: 21, presentes: 7, representados: 0, convocatoria: 'primera', reglas })
    expect(r.necesarios).toBe(7)
    expect(r.alcanzado).toBe(true)
  })

  it('respeta la fracción que fijen los estatutos (por ejemplo, la mitad)', () => {
    const mitad: ReglasAsociacion = { ...reglas, quorumPrimera: { numerador: 1, denominador: 2 } }
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 9, representados: 0, convocatoria: 'primera', reglas: mitad })
    expect(r.necesarios).toBe(10)
    expect(r.alcanzado).toBe(false)
  })
})

describe('calcularQuorum en segunda convocatoria (cualquier número)', () => {
  it('basta con una persona con las reglas por defecto', () => {
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 1, representados: 0, convocatoria: 'segunda', reglas })
    expect(r.necesarios).toBe(1)
    expect(r.alcanzado).toBe(true)
  })

  it('sin nadie no hay asamblea, aunque el mínimo configurado sea 0', () => {
    const r = calcularQuorum({
      censoConDerecho: 20, presentes: 0, representados: 0, convocatoria: 'segunda',
      reglas: { ...reglas, quorumSegundaMinimo: 0 },
    })
    expect(r.necesarios).toBe(1)
    expect(r.alcanzado).toBe(false)
  })

  it('aplica un mínimo propio de los estatutos', () => {
    const r = calcularQuorum({
      censoConDerecho: 20, presentes: 4, representados: 0, convocatoria: 'segunda',
      reglas: { ...reglas, quorumSegundaMinimo: 5 },
    })
    expect(r.alcanzado).toBe(false)
  })
})

describe('calcularQuorum rechaza datos imposibles', () => {
  it('más asistentes que censo', () => {
    expect(() =>
      calcularQuorum({ censoConDerecho: 5, presentes: 5, representados: 1, convocatoria: 'primera', reglas }),
    ).toThrow(RangeError)
  })

  it('números negativos o decimales', () => {
    expect(() =>
      calcularQuorum({ censoConDerecho: 5, presentes: -1, representados: 0, convocatoria: 'primera', reglas }),
    ).toThrow(RangeError)
    expect(() =>
      calcularQuorum({ censoConDerecho: 5.5, presentes: 1, representados: 0, convocatoria: 'primera', reglas }),
    ).toThrow(RangeError)
  })
})
