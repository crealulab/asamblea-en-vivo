import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import { codigoValido, formatearCodigo, huellaActa, limpiarCodigo, normalizarActa, urlVerificacion } from './verificacion'

describe('normalizarActa', () => {
  it('convierte CRLF y CR en LF', () => {
    expect(normalizarActa('a\r\nb\rc')).toBe('a\nb\nc')
  })
  it('quita espacios y tabuladores al final de cada línea y los saltos finales', () => {
    expect(normalizarActa('# Acta  \nUno\t\n\nDos   \n\n\n')).toBe('# Acta\nUno\n\nDos')
  })
  it('respeta los espacios del principio y de en medio', () => {
    expect(normalizarActa('  - Punto  uno')).toBe('  - Punto  uno')
  })
})

describe('huellaActa', () => {
  it('es el SHA-256 del texto normalizado, igual en Windows (CRLF) y en Linux (LF)', async () => {
    const esperado = createHash('sha256').update('Acta\nLínea con tilde', 'utf8').digest('hex')
    expect(await huellaActa('Acta  \r\nLínea con tilde\r\n')).toBe(esperado)
    expect(await huellaActa('Acta\nLínea con tilde')).toBe(esperado)
  })
  it('cambia si cambia una sola letra', async () => {
    expect(await huellaActa('Aprobado')).not.toBe(await huellaActa('Aprobada'))
  })
})

describe('código de verificación', () => {
  it('limpia, valida y formatea', () => {
    expect(limpiarCodigo(' abcde-fghjk ')).toBe('ABCDEFGHJK')
    expect(codigoValido('abcde-fghjk')).toBe(true)
    expect(codigoValido('ABCDE-FGHJ0')).toBe(false) // el 0 no está en el alfabeto
    expect(formatearCodigo('ABCDEFGHJK')).toBe('ABCDE-FGHJK')
  })
  it('el QR apunta a la web pública', () => {
    expect(urlVerificacion('abcde-fghjk')).toBe('https://asamblea-en-vivo.netlify.app/verificar/ABCDEFGHJK')
  })
})
