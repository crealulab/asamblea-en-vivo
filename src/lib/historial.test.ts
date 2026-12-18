import { describe, expect, it } from 'vitest'

import { aniosDisponibles, estadoActa, filtrarHistorial, resumirHistorial, textoAcuerdos, type FilaHistorial } from './historial'

const fila = (over: Partial<FilaHistorial> = {}): FilaHistorial => ({
  id: 'a1',
  titulo: 'Asamblea General Ordinaria 2026',
  tipo: 'ordinaria',
  fecha: '2026-12-17',
  convocatoria_actual: 'segunda',
  puntos_orden: [
    { requiere_votacion: true, estado: 'cerrado', aprobado: true },
    { requiere_votacion: true, estado: 'cerrado', aprobado: true },
    { requiere_votacion: true, estado: 'cerrado', aprobado: false },
    { requiere_votacion: true, estado: 'pendiente', aprobado: null },
    { requiere_votacion: false, estado: 'pendiente', aprobado: null },
  ],
  actas: [],
  registro_eventos: [{ tipo: 'asamblea_finalizada', detalle: { presentes: 5, representados: 2, censo_con_derecho: 19 } }],
  ...over,
})

describe('resumirHistorial', () => {
  it('cuenta acuerdos y asistencia al cerrar', () => {
    const r = resumirHistorial(fila())
    expect(r).toMatchObject({ anio: 2026, aprobados: 2, rechazados: 1, sinVotar: 1, asistencia: { presentes: 5, representados: 2, censo: 19 } })
    expect(textoAcuerdos(r)).toBe('2 aprobados · 1 rechazado · 1 sin votar')
  })
  it('sin el evento de cierre no inventa la asistencia', () => {
    expect(resumirHistorial(fila({ registro_eventos: [] })).asistencia).toBeNull()
  })
  it('busca el evento de cierre aunque haya otros eventos antes', () => {
    const r = resumirHistorial(fila({
      registro_eventos: [
        { tipo: 'acta_borrador_creado', detalle: {} },
        { tipo: 'asamblea_finalizada', detalle: { presentes: 3, representados: 1, censo_con_derecho: 19 } },
      ],
    }))
    expect(r.asistencia).toEqual({ presentes: 3, representados: 1, censo: 19 })
  })
})

describe('estadoActa', () => {
  const def = { id: 'x', estado: 'definitiva' as const, rectifica_a: null, creada_en: '2026-12-17T12:00:00Z' }
  it('distingue sin acta, borrador, definitiva y rectificaciones', () => {
    expect(estadoActa([])).toBe('sin_acta')
    expect(estadoActa([{ ...def, estado: 'borrador' }])).toBe('borrador')
    expect(estadoActa([def])).toBe('definitiva')
    expect(estadoActa([def, { id: 'y', estado: 'borrador', rectifica_a: 'x', creada_en: '2026-12-18T09:00:00Z' }])).toBe('rectificacion_en_borrador')
    expect(estadoActa([{ id: 'y', estado: 'definitiva', rectifica_a: 'x', creada_en: '2026-12-18T09:00:00Z' }, def])).toBe('rectificada')
  })
})

describe('filtrarHistorial', () => {
  const lista = [
    resumirHistorial(fila({ id: 'a', titulo: 'Asamblea Ordinaria 2025', fecha: '2025-06-01' })),
    resumirHistorial(fila({ id: 'b', titulo: 'Extraordinaria: cambio de sede', fecha: '2026-03-10' })),
    resumirHistorial(fila({ id: 'c', titulo: 'Asamblea Ordinaria 2026', fecha: '2026-12-17' })),
  ]
  it('filtra por año y ordena de la más reciente a la más antigua', () => {
    expect(filtrarHistorial(lista, { anio: 2026, texto: '' }).map((a) => a.id)).toEqual(['c', 'b'])
    expect(filtrarHistorial(lista, { anio: null, texto: '' }).map((a) => a.id)).toEqual(['c', 'b', 'a'])
  })
  it('busca en el título sin importar tildes ni mayúsculas', () => {
    expect(filtrarHistorial(lista, { anio: null, texto: 'EXTRAORDINARIA' }).map((a) => a.id)).toEqual(['b'])
    expect(filtrarHistorial(lista, { anio: null, texto: 'sedé' }).map((a) => a.id)).toEqual(['b'])
  })
  it('lista los años disponibles', () => {
    expect(aniosDisponibles(lista)).toEqual([2026, 2025])
  })
})
