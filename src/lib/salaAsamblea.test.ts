import { describe, expect, it } from 'vitest'

import { mensajeConstitucion } from './salaAsamblea'

describe('mensajeConstitucion', () => {
  it('explica cada error de la base de datos', () => {
    expect(mensajeConstitucion('sin_quorum')).toMatch(/quórum/)
    expect(mensajeConstitucion('antes_de_hora')).toBe('Todavía no es la hora.')
    expect(mensajeConstitucion('antes_de_hora', new Date(2027, 2, 20, 18, 30).toISOString())).toBe(
      'Todavía no es la hora (a partir de las 18:30).',
    )
    expect(mensajeConstitucion('otra cosa')).toBe('No se ha podido completar. Inténtalo otra vez.')
  })
})
