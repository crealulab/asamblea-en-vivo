import { describe, expect, it } from 'vitest'

import { REGLAS_LO_1_2002 } from '../reglas'
import {
  hoyEnMadrid,
  registroAbierto,
  borradorAFila,
  cambiarMateria,
  leerFecha,
  moverPunto,
  puntoVacio,
  puntosAFilas,
  validarAsamblea,
  type BorradorAsamblea,
  type BorradorPunto,
} from './asamblea'

const HOY = new Date(2026, 11, 16) // 16 de diciembre de 2026

function datos(cambios: Partial<BorradorAsamblea> = {}): BorradorAsamblea {
  return {
    titulo: 'Asamblea General Ordinaria 2027',
    tipo: 'ordinaria',
    lugar: 'Local social (ficticio)',
    fecha: '2027-02-20',
    horaPrimera: '18:00',
    horaSegunda: '18:30',
    convocadaEn: '2027-01-20',
    presidente: '',
    secretario: '',
    ...cambios,
  }
}

function punto(cambios: Partial<BorradorPunto> = {}): BorradorPunto {
  return { ...puntoVacio(), titulo: 'Aprobación de cuentas', ...cambios }
}

describe('validarAsamblea', () => {
  it('acepta una asamblea correcta sin avisos', () => {
    const r = validarAsamblea(datos(), [punto()], REGLAS_LO_1_2002, HOY)
    expect(r.valido).toBe(true)
    expect(r.avisos).toEqual([])
  })

  it('exige título, fecha y al menos un punto', () => {
    const r = validarAsamblea(datos({ titulo: '  ', fecha: '' }), [], REGLAS_LO_1_2002, HOY)
    expect(r.valido).toBe(false)
    expect(Object.keys(r.errores).sort()).toEqual(['fecha', 'puntos', 'titulo'])
  })

  it('exige el título de cada punto', () => {
    const p = punto({ titulo: '' })
    const r = validarAsamblea(datos(), [p], REGLAS_LO_1_2002, HOY)
    expect(r.erroresPuntos[p.clave]).toContain('punto 1')
  })

  it('exige la separación mínima entre convocatorias', () => {
    const r = validarAsamblea(datos({ horaSegunda: '18:15' }), [punto()], REGLAS_LO_1_2002, HOY)
    expect(r.errores.horaSegunda).toContain('30 minutos')
    expect(validarAsamblea(datos({ horaSegunda: '18:30' }), [punto()], REGLAS_LO_1_2002, HOY).valido).toBe(true)
  })

  it('avisa si la convocatoria se envía con menos de 15 días', () => {
    const r = validarAsamblea(datos({ convocadaEn: '2027-02-10' }), [punto()], REGLAS_LO_1_2002, HOY)
    expect(r.valido).toBe(true)
    expect(r.avisos[0]).toContain('10 días')
  })

  it('no deja poner un envío posterior a la reunión', () => {
    const r = validarAsamblea(datos({ convocadaEn: '2027-03-01' }), [punto()], REGLAS_LO_1_2002, HOY)
    expect(r.errores.convocadaEn).toBeDefined()
  })

  it('recuerda anotar la fecha de envío si falta', () => {
    const r = validarAsamblea(datos({ convocadaEn: '' }), [punto()], REGLAS_LO_1_2002, HOY)
    expect(r.valido).toBe(true)
    expect(r.avisos[0]).toContain('fecha de envío')
  })

  it('avisa si la reunión es en el pasado', () => {
    const r = validarAsamblea(datos({ fecha: '2026-12-01', convocadaEn: '2026-11-01' }), [punto()], REGLAS_LO_1_2002, HOY)
    expect(r.avisos).toContain('La fecha de la reunión ya ha pasado.')
  })

  it('avisa si un punto de estatutos va con mayoría simple', () => {
    const p = punto({ materia: 'estatutos', tipoMayoria: 'simple' })
    const r = validarAsamblea(datos(), [p], REGLAS_LO_1_2002, HOY)
    expect(r.valido).toBe(true)
    expect(r.avisos[0]).toContain('mayoría cualificada')
  })

  it('no avisa de mayoría en un punto sin votación', () => {
    const p = punto({ materia: 'estatutos', tipoMayoria: 'simple', requiereVotacion: false })
    expect(validarAsamblea(datos(), [p], REGLAS_LO_1_2002, HOY).avisos).toEqual([])
  })
})

describe('orden del día', () => {
  it('al elegir estatutos propone mayoría cualificada, y al volver a ordinaria, simple', () => {
    const p = cambiarMateria(punto(), 'estatutos')
    expect(p.tipoMayoria).toBe('cualificada')
    expect(cambiarMateria(p, 'ordinaria').tipoMayoria).toBe('simple')
  })

  it('mueve puntos arriba y abajo sin salirse de la lista', () => {
    const lista = [punto({ titulo: 'A' }), punto({ titulo: 'B' }), punto({ titulo: 'C' })]
    expect(moverPunto(lista, 2, -1).map((p) => p.titulo)).toEqual(['A', 'C', 'B'])
    expect(moverPunto(lista, 0, -1)).toBe(lista)
    expect(moverPunto(lista, 2, 1)).toBe(lista)
  })

  it('numera los puntos por su posición y guarda simple si no se vota', () => {
    const filas = puntosAFilas('id', [punto({ titulo: 'A', votacionSecreta: false }), punto({ titulo: 'B', requiereVotacion: false, tipoMayoria: 'cualificada' })])
    expect(filas.map((f) => f.orden)).toEqual([1, 2])
    expect(filas[1].tipo_mayoria).toBe('simple')
    expect(filas[0].votacion_secreta).toBe(false)
    expect(filas[1].votacion_secreta).toBe(true)
  })
})

describe('conversiones', () => {
  it('guarda los textos opcionales vacíos como null', () => {
    const fila = borradorAFila(datos({ lugar: '  ', convocadaEn: '' }))
    expect(fila.lugar).toBeNull()
    expect(fila.convocada_en).toBeNull()
  })

  it('lee fechas válidas y rechaza las imposibles', () => {
    expect(leerFecha('2027-02-20')?.getDate()).toBe(20)
    expect(leerFecha('2027-02-30')).toBeNull()
    expect(leerFecha('20/02/2027')).toBeNull()
  })
})

describe('registroAbierto', () => {
  it('convocada no basta: hace falta abrir el registro en la sala', () => {
    expect(registroAbierto({ estado: 'borrador', registro_abierto_en: null })).toBe(false)
    expect(registroAbierto({ estado: 'convocada', registro_abierto_en: null })).toBe(false)
    expect(registroAbierto({ estado: 'convocada', registro_abierto_en: '2027-02-20T17:30:00Z' })).toBe(true)
  })
  it('en curso siempre está abierto y finalizada nunca', () => {
    expect(registroAbierto({ estado: 'en_curso', registro_abierto_en: null })).toBe(true)
    expect(registroAbierto({ estado: 'finalizada', registro_abierto_en: '2027-02-20T17:30:00Z' })).toBe(false)
  })
})

describe('hoyEnMadrid', () => {
  it('usa la fecha de España, no la UTC', () => {
    expect(hoyEnMadrid(new Date('2026-12-22T23:30:00Z'))).toBe('2026-12-23')
    expect(hoyEnMadrid(new Date('2026-07-01T10:00:00Z'))).toBe('2026-07-01')
  })
})
