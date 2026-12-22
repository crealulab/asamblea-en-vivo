import { describe, expect, it } from 'vitest'

import type { SocioCsv } from './censo'
import { compararConCenso, ordenarPorNumero, problemaSocio, resumenImportacion, type SocioGuardado } from './socios'

const guardado = (numero: string, cambios: Partial<SocioGuardado> = {}): SocioGuardado => ({
  id: `id-${numero}`,
  numero_socio: numero,
  nombre: 'Ana',
  apellidos: 'Robles',
  email: 'ana@example.com',
  derecho_voto: true,
  activo: true,
  ...cambios,
})
const csv = (numero: string, cambios: Partial<SocioCsv> = {}): SocioCsv => ({
  numero_socio: numero,
  nombre: 'Ana',
  apellidos: 'Robles',
  email: 'ana@example.com',
  derecho_voto: true,
  ...cambios,
})

describe('importar el CSV sobre el censo guardado', () => {
  it('separa altas, cambios, sin cambios y quién falta', () => {
    const v = compararConCenso(
      [csv('001'), csv('002', { email: 'nuevo@example.com' }), csv('004')],
      [guardado('001'), guardado('002'), guardado('003')],
    )
    expect(v.altas.map((s) => s.numero_socio)).toEqual(['004'])
    expect(v.cambios).toHaveLength(1)
    expect(v.cambios[0].campos).toEqual(['email'])
    expect(v.sinCambios).toBe(1)
    expect(v.noEstan.map((s) => s.numero_socio)).toEqual(['003'])
  })

  it('un socio de baja que vuelve a aparecer se reactiva', () => {
    const v = compararConCenso([csv('001')], [guardado('001', { activo: false })])
    expect(v.cambios[0].campos).toEqual(['vuelve de baja'])
    expect(v.noEstan).toEqual([])
  })

  it('detecta el cambio de derecho a voto y de apellidos', () => {
    const v = compararConCenso([csv('001', { derecho_voto: false, apellidos: 'Prieto' })], [guardado('001')])
    expect(v.cambios[0].campos).toEqual(['apellidos', 'derecho a voto'])
  })

  it('los socios ya de baja que no están en el CSV no se cuentan como que faltan', () => {
    expect(compararConCenso([], [guardado('001', { activo: false })]).noEstan).toEqual([])
  })

  it('resume en una frase', () => {
    const v = compararConCenso([csv('001'), csv('002')], [guardado('001'), guardado('003')])
    expect(resumenImportacion(v)).toBe('1 alta · 0 cambios · 1 sin cambios · 1 socio activo no está en el archivo')
  })
})

describe('alta y edición a mano', () => {
  const base = { numero_socio: '021', nombre: 'Lola', apellidos: 'Ruiz', email: '' }
  it('acepta un socio sin email', () => expect(problemaSocio(base, ['001'])).toBeNull())
  it('no repite número', () => expect(problemaSocio(base, ['021'])).toContain('Ya hay'))
  it('pide nombre y apellidos', () => {
    expect(problemaSocio({ ...base, nombre: ' ' }, [])).toBe('Falta el nombre.')
    expect(problemaSocio({ ...base, apellidos: '' }, [])).toBe('Faltan los apellidos.')
  })
  it('revisa el formato del email', () => expect(problemaSocio({ ...base, email: 'lola@' }, [])).toContain('email'))
})

it('ordena los números de socio como una persona', () => {
  expect(ordenarPorNumero([{ numero_socio: '10' }, { numero_socio: '2' }, { numero_socio: '001' }]).map((s) => s.numero_socio)).toEqual([
    '001',
    '2',
    '10',
  ])
})
