import { describe, expect, it } from 'vitest'

import { colaDeTurnos, cronometro, nombreCorto, type Turno } from './turnos'

const turno = (id: string, estado: Turno['estado'], pedido_en: string): Turno => ({
  id, estado, pedido_en, inicio_en: null, fin_en: null,
  participantes: { simulado: false, socios: { numero_socio: id, nombre: `Socio${id}`, apellidos: 'Ficticio' } },
})

describe('colaDeTurnos', () => {
  it('ordena la cola por hora de petición y separa a quien habla', () => {
    const r = colaDeTurnos([
      turno('3', 'pedido', '2027-02-20T18:10:05Z'),
      turno('1', 'hablando', '2027-02-20T18:09:00Z'),
      turno('2', 'pedido', '2027-02-20T18:10:01Z'),
      turno('4', 'retirado', '2027-02-20T18:08:00Z'),
      turno('5', 'terminado', '2027-02-20T18:05:00Z'),
    ])
    expect(r.hablando?.id).toBe('1')
    expect(r.cola.map((t) => t.id)).toEqual(['2', '3'])
    expect(r.intervenciones).toBe(2)
  })
  it('en la proyección, solo nombre de pila y número', () => {
    expect(nombreCorto(turno('007', 'pedido', ''))).toBe('Socio007 (n.º 007)')
  })
})

describe('cronometro', () => {
  const inicio = '2027-02-20T18:00:00Z'
  const t = (s: number) => new Date(inicio).getTime() + s * 1000
  it('cuenta en mm:ss y cambia de fase en el último minuto y al pasarse', () => {
    expect(cronometro(inicio, t(65), 3)).toMatchObject({ texto: '01:05', fase: 'normal' })
    expect(cronometro(inicio, t(120), 3).fase).toBe('ultimo-minuto')
    expect(cronometro(inicio, t(181), 3)).toMatchObject({ texto: '03:01', fase: 'pasado' })
  })
})
