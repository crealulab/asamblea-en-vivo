import { describe, expect, it } from 'vitest'

import { mensajeRegistro, normalizarCodigo, problemaCodigo, urlEntrada } from './entrada'

describe('normalizarCodigo', () => {
  it('quita espacios y guiones y pasa a mayúsculas', () => {
    expect(normalizarCodigo(' abc-234 ')).toBe('ABC234')
    expect(normalizarCodigo('ABC 234')).toBe('ABC234')
  })
})

describe('problemaCodigo', () => {
  it('acepta un código bien escrito, con o sin espacio', () => {
    expect(problemaCodigo('abc 234')).toBeNull()
  })
  it('pide el código si está vacío', () => {
    expect(problemaCodigo('  ')).toBe('Escribe el código de tu tarjeta.')
  })
  it('avisa si la longitud no es 6', () => {
    expect(problemaCodigo('ABC23')).toBe('El código tiene 6 caracteres (letras y números).')
  })
  it('explica que no se usan 0, O, 1, I ni L', () => {
    expect(problemaCodigo('ABC230')).toBe('El código no lleva «0». Revisa la tarjeta (los códigos no usan 0, O, 1, I ni L).')
  })
})

describe('mensajeRegistro', () => {
  it('dice cuántos intentos quedan', () => {
    expect(mensajeRegistro({ ok: false, error: 'codigo_incorrecto', quedan: 1 })).toBe(
      'Ese código no es de esta asamblea. Revisa tu tarjeta. Te queda 1 intento.',
    )
  })
  it('calcula los minutos de espera tras el bloqueo', () => {
    const ahora = new Date('2027-03-20T10:00:00Z')
    expect(mensajeRegistro({ ok: false, error: 'demasiados_intentos', hasta: '2027-03-20T10:14:30Z' }, ahora)).toBe(
      'Demasiados códigos incorrectos. Espera 15 minutos o pide ayuda a la secretaría.',
    )
  })
  it('explica qué hacer si el código ya se usó', () => {
    expect(mensajeRegistro({ ok: false, error: 'codigo_ya_usado' })).toMatch(/otro móvil/)
  })
})

describe('urlEntrada', () => {
  it('monta la dirección del QR sin barras dobles', () => {
    expect(urlEntrada('https://asamblea-en-vivo.netlify.app/', 'abc')).toBe('https://asamblea-en-vivo.netlify.app/a/abc')
  })
})
