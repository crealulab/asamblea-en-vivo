import { describe, expect, it } from 'vitest'

import { generarActa, horaMadrid, quedanPendientes, textoRectificacion, type DatosActa } from './acta'

const socio = (n: string, nombre: string) => ({ numero_socio: n, nombre, apellidos: 'Ficticia' })

const datos: DatosActa = {
  asociacion: { nombre: 'Asociación Vecinal El Olivar (ficticia)', cif: 'G00000000' },
  asamblea: {
    titulo: 'Asamblea General Ordinaria 2026',
    tipo: 'ordinaria',
    lugar: 'Centro cívico',
    fecha: '2026-12-17',
    hora_primera: '10:00:00',
    hora_segunda: '10:30:00',
    convocada_en: '2026-11-30',
    presidente: 'Pilar Presidenta',
    secretario: 'Sergio Secretario',
    convocatoria_actual: 'segunda',
    iniciada_en: '2026-12-17T09:35:00Z',
    finalizada_en: '2026-12-17T11:00:00Z',
  },
  participantes: [
    { id: 'ana', derecho_voto: true, presente: true, llegada_en: '2026-12-17T09:20:00Z', socios: socio('001', 'Ana') },
    { id: 'eva', derecho_voto: true, presente: true, llegada_en: '2026-12-17T10:05:00Z', socios: socio('005', 'Eva') },
    { id: 'tom', derecho_voto: false, presente: true, llegada_en: '2026-12-17T09:25:00Z', socios: socio('018', 'Tomás') },
    { id: 'fer', derecho_voto: true, presente: false, llegada_en: null, socios: socio('006', 'Fermín') },
    { id: 'gus', derecho_voto: true, presente: false, llegada_en: null, socios: socio('007', 'Gus') },
  ],
  delegaciones: [{ representado_id: 'fer', representante_id: 'ana' }],
  puntos: [
    { id: 'p1', orden: 1, titulo: 'Cuentas', descripcion: null, requiere_votacion: true, materia: 'ordinaria', tipo_mayoria: 'simple', votacion_secreta: true, estado: 'cerrado', votos_si: 2, votos_no: 1, votos_abstencion: 0, base_presentes_representados: 3 },
    { id: 'p2', orden: 2, titulo: 'Estatutos', descripcion: 'Artículo 8.', requiere_votacion: true, materia: 'estatutos', tipo_mayoria: 'cualificada', votacion_secreta: false, estado: 'cerrado', votos_si: 1, votos_no: 1, votos_abstencion: 1, base_presentes_representados: 3 },
    { id: 'p3', orden: 3, titulo: 'Presupuesto', descripcion: null, requiere_votacion: true, materia: 'ordinaria', tipo_mayoria: 'simple', votacion_secreta: true, estado: 'pendiente', votos_si: null, votos_no: null, votos_abstencion: null, base_presentes_representados: null },
    { id: 'p4', orden: 4, titulo: 'Ruegos y preguntas', descripcion: null, requiere_votacion: false, materia: 'ordinaria', tipo_mayoria: 'simple', votacion_secreta: true, estado: 'pendiente', votos_si: null, votos_no: null, votos_abstencion: null, base_presentes_representados: null },
  ],
  quorumInicial: { censo_con_derecho: 4, presentes: 1, representados: 1, computables: 2, necesarios: 1 },
  votosNominales: [
    { punto_id: 'p2', participante_id: 'ana', opcion: 'si' },
    { punto_id: 'p2', participante_id: 'fer', opcion: 'no' },
    { punto_id: 'p2', participante_id: 'eva', opcion: 'abstencion' },
  ],
}

describe('generarActa', () => {
  const acta = generarActa(datos)

  it('lleva los datos de la sesión con horas de España', () => {
    expect(acta).toContain('# Acta de la Asamblea General Ordinaria')
    expect(acta).toContain('CIF G00000000')
    expect(acta).toContain('**segunda convocatoria**')
    expect(acta).toContain('**Hora de inicio:** 10:35 · **Hora de finalización:** 12:00')
  })
  it('lista presentes, quién llegó tarde, quién no tiene voto y los representados', () => {
    expect(acta).toContain('### Socios presentes (3)')
    expect(acta).toContain('Eva Ficticia (n.º 005) (llegó a las 11:05)')
    expect(acta).toContain('Tomás Ficticia (n.º 018) (sin derecho a voto)')
    expect(acta).toContain('Fermín Ficticia (n.º 006), representado/a por Ana Ficticia (n.º 001)')
    expect(acta).not.toContain('Gus')
  })
  it('usa la foto del quórum al constituirse', () => {
    expect(acta).toContain('había 1 socio presente y 1 representado')
    expect(acta).toContain('2 en total sobre un censo de 4')
    expect(acta).not.toContain('en totals')
  })
  it('en votación secreta solo da totales, y en nominal los nombres', () => {
    expect(acta).toContain('**Votación** (secreta, mayoría simple): 2 votos a favor, 1 voto en contra y 0 abstenciones')
    expect(acta).toContain('**Acuerdo:** APROBADO.')
    expect(acta).toContain('(nominal, mayoría cualificada, materia: modificación de estatutos)')
    expect(acta).toContain('- A favor: Ana Ficticia')
    expect(acta).toContain('- En contra: Fermín Ficticia')
    expect(acta).toContain('**Acuerdo:** RECHAZADO.')
  })
  it('distingue puntos sin votar y sin votación', () => {
    expect(acta).toContain('**Este punto no se sometió a votación.**')
    expect(acta).toContain('Punto sin votación.')
  })
  it('deja marcas para completar y espacio para las firmas', () => {
    expect(quedanPendientes(acta)).toBe(4)
    expect(acta).toContain('Firma de la secretaría: ______________________ (Sergio Secretario)')
    expect(acta).toContain('Vº Bº de la presidencia')
  })

  it('cuenta las intervenciones del turno de palabra sin nombres, solo si las hubo', () => {
    expect(generarActa(datos)).not.toContain('Turno de palabra')
    const conTurnos = generarActa({ ...datos, intervenciones: 3 })
    expect(conTurnos).toContain('Intervinieron 3 socios en el turno de palabra.')
    expect(generarActa({ ...datos, intervenciones: 1 })).toContain('Intervino 1 socio en')
  })
})

describe('utilidades del acta', () => {
  it('la rectificación copia el original y pide explicar el cambio', () => {
    const r = textoRectificacion('# Acta', '17 de diciembre de 2026')
    expect(r.startsWith('**Rectificación**')).toBe(true)
    expect(r).toContain('# Acta')
    expect(quedanPendientes(r)).toBe(1)
  })
  it('hora en España aunque el instante venga en UTC', () => {
    expect(horaMadrid('2026-07-01T10:00:00Z')).toBe('12:00')
    expect(horaMadrid(null)).toBe('—')
  })
})
