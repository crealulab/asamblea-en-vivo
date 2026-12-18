import { describe, expect, it } from 'vitest'

import { aplicarRedaccionIA } from './ia'

describe('aplicarRedaccionIA', () => {
  it('sustituye las marcas en el orden de los puntos', () => {
    const texto = '[Completa aquí una deliberación]\n\nOtro\n\n[Completa aquí otra deliberación]'
    expect(aplicarRedaccionIA(texto, ['Se explicó el presupuesto.', 'Se aprobaron las cuentas.']))
      .toBe('Se explicó el presupuesto.\n\nOtro\n\nSe aprobaron las cuentas.')
  })

  it('conserva una marca si falta texto para esa parte', () => {
    expect(aplicarRedaccionIA('[Completa aquí deliberación]', [])).toBe('[Completa aquí redacta esta deliberación]')
  })
})
