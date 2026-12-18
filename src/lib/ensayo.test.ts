import { describe, expect, it } from 'vitest'

import { hayEnsayo, mensajeEnsayo, pausaAleatoria, repetirConPausas } from './ensayo'

describe('modo ensayo', () => {
  it('detecta socios simulados', () => {
    expect(hayEnsayo([{ simulado: false }, { simulado: true }])).toBe(true)
    expect(hayEnsayo([{ simulado: false }])).toBe(false)
  })
  it('pausa entre 1 y 2 segundos', () => {
    expect(pausaAleatoria(0)).toBe(1000)
    expect(pausaAleatoria(1)).toBe(2000)
  })
  it('explica que solo vale en la demostración', () => {
    expect(mensajeEnsayo('sin_permiso')).toContain('demostración')
  })
  it('repite hasta que no quedan candidatos', async () => {
    let quedan = 3
    const r = await repetirConPausas(async () => (quedan-- > 0 ? { ok: true } : { ok: false, error: 'sin_candidatos' }), 10, {
      esperar: async () => {},
    })
    expect(r).toEqual({ hechos: 3, error: 'sin_candidatos' })
  })
  it('se puede detener a mitad', async () => {
    let llamadas = 0
    const r = await repetirConPausas(async () => ({ ok: true }), 10, { esperar: async () => {}, seguir: () => llamadas++ < 2 })
    expect(r.hechos).toBe(2)
  })
})
