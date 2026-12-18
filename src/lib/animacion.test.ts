import { describe, expect, it } from 'vitest'

import { frenado, porcentajes, valorContador } from './animacion'

describe('animación de resultados', () => {
  it('reparte en porcentajes sobre los votos emitidos', () => {
    expect(porcentajes(6, 3, 1)).toEqual({ si: 60, no: 30, abstencion: 10 })
    expect(porcentajes(0, 0, 0)).toEqual({ si: 0, no: 0, abstencion: 0 })
  })
  it('el contador empieza en 0, termina exacto y nunca se pasa', () => {
    expect(valorContador(12, 0, 1500)).toBe(0)
    expect(valorContador(12, 1500, 1500)).toBe(12)
    expect(valorContador(12, 5000, 1500)).toBe(12)
    expect(valorContador(12, 750, 1500)).toBeGreaterThan(6) // frena al final
  })
  it('la curva va de 0 a 1', () => {
    expect(frenado(0)).toBe(0)
    expect(frenado(1)).toBe(1)
  })
})
