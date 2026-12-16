import { describe, expect, it } from 'vitest'

import { REGLAS_LO_1_2002, type ReglasAsociacion } from './tipos'
import { validarReglas } from './validarReglas'

function reglas(cambios: Partial<ReglasAsociacion> = {}): ReglasAsociacion {
  return { ...REGLAS_LO_1_2002, ...cambios }
}

describe('validarReglas', () => {
  it('acepta las reglas de la ley sin avisos', () => {
    const r = validarReglas(reglas())
    expect(r.valido).toBe(true)
    expect(r.errores).toEqual({})
    expect(r.avisos).toEqual([])
  })

  it('acepta un quórum más exigente (la mitad) sin avisos', () => {
    const r = validarReglas(reglas({ quorumPrimera: { numerador: 1, denominador: 2 } }))
    expect(r.valido).toBe(true)
    expect(r.avisos).toEqual([])
  })

  it('avisa si el quórum en primera es menor que un tercio', () => {
    const r = validarReglas(reglas({ quorumPrimera: { numerador: 1, denominador: 4 } }))
    expect(r.valido).toBe(true)
    expect(r.avisos).toHaveLength(1)
    expect(r.avisos[0]).toContain('1/4')
  })

  it('rechaza una fracción mayor que 1', () => {
    const r = validarReglas(reglas({ quorumPrimera: { numerador: 4, denominador: 3 } }))
    expect(r.valido).toBe(false)
    expect(r.errores.quorumPrimeraNumerador).toBeDefined()
  })

  it('rechaza un denominador 0 o con decimales', () => {
    expect(validarReglas(reglas({ quorumPrimera: { numerador: 1, denominador: 0 } })).errores.quorumPrimeraDenominador).toBeDefined()
    expect(validarReglas(reglas({ quorumPrimera: { numerador: 1, denominador: 2.5 } })).errores.quorumPrimeraDenominador).toBeDefined()
  })

  it('rechaza un mínimo de 0 personas en segunda convocatoria', () => {
    expect(validarReglas(reglas({ quorumSegundaMinimo: 0 })).errores.quorumSegundaMinimo).toBeDefined()
  })

  it('permite 0 delegaciones (no se puede delegar) y rechaza negativas', () => {
    expect(validarReglas(reglas({ maxDelegaciones: 0 })).valido).toBe(true)
    expect(validarReglas(reglas({ maxDelegaciones: -1 })).errores.maxDelegaciones).toBeDefined()
  })

  it('avisa si la antelación es menor de 15 días', () => {
    const r = validarReglas(reglas({ diasAntelacionConvocatoria: 10 }))
    expect(r.valido).toBe(true)
    expect(r.avisos.some((a) => a.includes('15 días'))).toBe(true)
  })

  it('avisa si hay menos de 30 minutos entre convocatorias', () => {
    const r = validarReglas(reglas({ minutosEntreConvocatorias: 15 }))
    expect(r.valido).toBe(true)
    expect(r.avisos).toHaveLength(1)
  })

  it('no da avisos mientras haya errores', () => {
    const r = validarReglas(reglas({ diasAntelacionConvocatoria: 5, maxDelegaciones: -2 }))
    expect(r.valido).toBe(false)
    expect(r.avisos).toEqual([])
  })
})
