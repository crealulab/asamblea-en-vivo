import { resolverVotacion, type Convocatoria, type Materia, type TipoMayoria } from '../reglas'
import { fechaLarga, horaCorta, NOMBRE_MATERIA } from './asamblea'
import { supabase } from './supabase'

/** Marca de texto pendiente de completar en el borrador. */
export const MARCA_PENDIENTE = '[Completa aquí'

/** Todo lo que hace falta para redactar el acta (se lee de la base de datos). */
export interface DatosActa {
  asociacion: { nombre: string; cif: string | null }
  asamblea: {
    titulo: string
    tipo: 'ordinaria' | 'extraordinaria'
    lugar: string | null
    fecha: string
    hora_primera: string
    hora_segunda: string
    convocada_en: string | null
    presidente: string | null
    secretario: string | null
    convocatoria_actual: Convocatoria
    iniciada_en: string | null
    finalizada_en: string | null
  }
  participantes: {
    id: string
    derecho_voto: boolean
    presente: boolean
    llegada_en: string | null
    socios: { numero_socio: string; nombre: string; apellidos: string } | null
  }[]
  delegaciones: { representado_id: string; representante_id: string }[]
  puntos: {
    id: string
    orden: number
    titulo: string
    descripcion: string | null
    requiere_votacion: boolean
    materia: Materia
    tipo_mayoria: TipoMayoria
    votacion_secreta: boolean
    estado: 'pendiente' | 'votando' | 'cerrado'
    votos_si: number | null
    votos_no: number | null
    votos_abstencion: number | null
    base_presentes_representados: number | null
  }[]
  /** Foto del quórum guardada al constituir la asamblea (registro_eventos «asamblea_iniciada»). */
  quorumInicial: { censo_con_derecho: number; presentes: number; representados: number; computables: number; necesarios: number } | null
  /** Solo en votaciones nominales: quién votó qué. */
  votosNominales: { punto_id: string; participante_id: string; opcion: 'si' | 'no' | 'abstencion' | null }[]
  /** Socios distintos que hablaron en el turno de palabra (hito 18). Sin nombres: si quiere, los escribe la secretaría. */
  intervenciones?: number
}

/** «18:05» en hora de España, sea cual sea la zona del ordenador. */
export function horaMadrid(instante: string | null): string {
  if (!instante) return '—'
  return new Date(instante).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' })
}

function nombre(p: DatosActa['participantes'][number] | undefined): string {
  if (!p?.socios) return 'Socio desconocido'
  return `${p.socios.nombre} ${p.socios.apellidos} (n.º ${p.socios.numero_socio})`
}

function listaNombres(personas: DatosActa['participantes']): string {
  return personas.length === 0 ? 'nadie' : personas.map((p) => (p.socios ? `${p.socios.nombre} ${p.socios.apellidos}` : '—')).join(', ')
}

function cantidad(cantidad: number, singular: string, plural = `${singular}s`): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`
}

/**
 * Borrador del acta en Markdown con el contenido que exige la LO 1/2002 y la práctica habitual:
 * lugar, fecha y hora, convocatoria, asistentes y representados, quórum, orden del día,
 * deliberaciones (para completar), acuerdos con el resultado de cada votación, cierre y firmas.
 * En las votaciones secretas solo aparecen los totales.
 */
export function generarActa(d: DatosActa): string {
  const { asamblea: a } = d
  const porId = new Map(d.participantes.map((p) => [p.id, p]))
  const l: string[] = []
  const tipo = a.tipo === 'extraordinaria' ? 'Asamblea General Extraordinaria' : 'Asamblea General Ordinaria'

  l.push(`# Acta de la ${tipo}`, '')
  l.push(`**${d.asociacion.nombre}**${d.asociacion.cif ? ` · CIF ${d.asociacion.cif}` : ''}`, '')
  l.push(`**${a.titulo}**`, '')

  l.push('## Datos de la sesión', '')
  l.push(`- **Lugar:** ${a.lugar || '[Completa aquí el lugar]'}`)
  l.push(`- **Fecha:** ${fechaLarga(a.fecha)}`)
  l.push(
    `- **Convocatoria:** primera a las ${horaCorta(a.hora_primera)} y segunda a las ${horaCorta(a.hora_segunda)}. ` +
      `La asamblea se celebró en **${a.convocatoria_actual} convocatoria**.`,
  )
  if (a.convocada_en) l.push(`- **Convocatoria enviada el:** ${fechaLarga(a.convocada_en)}`)
  l.push(`- **Hora de inicio:** ${horaMadrid(a.iniciada_en)} · **Hora de finalización:** ${horaMadrid(a.finalizada_en)}`)
  l.push(`- **Presidencia:** ${a.presidente || '[Completa aquí quién preside]'}`)
  l.push(`- **Secretaría:** ${a.secretario || '[Completa aquí quién levanta el acta]'}`, '')

  // Asistencia
  const presentes = d.participantes.filter((p) => p.presente)
  const conVoto = d.participantes.filter((p) => p.derecho_voto)
  const representados = d.delegaciones
    .map((del) => ({ rdo: porId.get(del.representado_id), rte: porId.get(del.representante_id) }))
    .filter((x) => x.rdo && !x.rdo.presente && x.rdo.derecho_voto && x.rte?.presente)

  l.push('## Asistencia y quórum', '')
  const q = d.quorumInicial
  if (q) {
    l.push(
      `Al constituirse la asamblea había ${cantidad(q.presentes, 'socio presente', 'socios presentes')} y ` +
        `${cantidad(q.representados, 'representado', 'representados')} con derecho a voto, ` +
        `${q.computables} en total sobre un censo de ${q.censo_con_derecho}. Hacían falta ${q.necesarios}, por lo que **hubo quórum** ` +
        `en ${a.convocatoria_actual} convocatoria.`,
      '',
    )
  } else {
    l.push(`Censo con derecho a voto: ${conVoto.length} socios.`, '')
  }
  l.push(`### Socios presentes (${presentes.length})`, '')
  for (const p of presentes) {
    const notas: string[] = []
    if (!p.derecho_voto) notas.push('sin derecho a voto')
    if (p.llegada_en && a.iniciada_en && p.llegada_en > a.iniciada_en) notas.push(`llegó a las ${horaMadrid(p.llegada_en)}`)
    l.push(`- ${nombre(p)}${notas.length ? ` (${notas.join(', ')})` : ''}`)
  }
  if (presentes.length === 0) l.push('- Ninguno')
  l.push('', `### Socios representados (${representados.length})`, '')
  for (const x of representados) l.push(`- ${nombre(x.rdo)}, representado/a por ${nombre(x.rte)}, con autorización escrita`)
  if (representados.length === 0) l.push('- Ninguno')
  l.push('')

  // Orden del día
  l.push('## Orden del día', '')
  for (const p of d.puntos) l.push(`${p.orden}. ${p.titulo}`)
  l.push('')

  // Deliberaciones y acuerdos
  l.push('## Deliberaciones y acuerdos', '')
  for (const p of d.puntos) {
    l.push(`### ${p.orden}. ${p.titulo}`, '')
    if (p.descripcion) l.push(p.descripcion, '')
    l.push(`*Deliberaciones:* ${MARCA_PENDIENTE} un resumen de lo que se trató en este punto.]`, '')
    if (!p.requiere_votacion) {
      l.push('Punto sin votación.', '')
      continue
    }
    if (p.estado !== 'cerrado' || p.votos_si === null || p.votos_no === null || p.votos_abstencion === null || p.base_presentes_representados === null) {
      l.push('**Este punto no se sometió a votación.**', '')
      continue
    }
    const r = resolverVotacion({
      si: p.votos_si,
      no: p.votos_no,
      abstencion: p.votos_abstencion,
      presentesYRepresentados: p.base_presentes_representados,
      tipo: p.tipo_mayoria,
    })
    const mayoria = p.tipo_mayoria === 'cualificada' ? 'mayoría cualificada' : 'mayoría simple'
    const materia = p.materia !== 'ordinaria' ? `, materia: ${NOMBRE_MATERIA[p.materia].toLowerCase()}` : ''
    l.push(
      `**Votación** (${p.votacion_secreta ? 'secreta' : 'nominal'}, ${mayoria}${materia}): ` +
          `${cantidad(p.votos_si, 'voto a favor', 'votos a favor')}, ${cantidad(p.votos_no, 'voto en contra', 'votos en contra')} y ` +
          `${cantidad(p.votos_abstencion, 'abstención', 'abstenciones')}, sobre ` +
          `${cantidad(p.base_presentes_representados, 'socio presente y representado', 'socios presentes y representados')} con derecho a voto` +
          `${r.sinVotar > 0 ? ` (${cantidad(r.sinVotar, 'persona no votó', 'personas no votaron')})` : ''}.`,
      '',
    )
    if (!p.votacion_secreta) {
      const votos = d.votosNominales.filter((v) => v.punto_id === p.id)
      const de = (op: string) => listaNombres(votos.filter((v) => v.opcion === op).map((v) => porId.get(v.participante_id)).filter((x) => x !== undefined))
      l.push(`- A favor: ${de('si')}`, `- En contra: ${de('no')}`, `- Abstención: ${de('abstencion')}`, '')
    }
    l.push(`**Acuerdo:** ${r.aprobado ? 'APROBADO' : 'RECHAZADO'}. ${r.explicacion}`, '')
  }

  if (d.intervenciones && d.intervenciones > 0) {
    l.push(`## Turno de palabra`, '')
    l.push(
      `${d.intervenciones === 1 ? 'Intervino' : 'Intervinieron'} ${cantidad(d.intervenciones, 'socio', 'socios')} en el turno de palabra. ` +
        `${MARCA_PENDIENTE}, si se desea, quién intervino y un resumen.]`,
      '',
    )
  }

  // Cierre y firmas
  l.push('## Cierre', '')
  l.push(
    `Sin más asuntos que tratar, la presidencia levanta la sesión a las ${horaMadrid(a.finalizada_en)}, ` +
      'de lo que, como secretario/a, doy fe con el visto bueno de la presidencia.',
    '',
  )
  l.push(`Firma de la secretaría: ______________________ (${a.secretario || '—'})`, '')
  l.push(`Vº Bº de la presidencia: ______________________ (${a.presidente || '—'})`)
  return l.join('\n')
}

/** Texto inicial de una rectificación: copia el acta definitiva con una nota delante. */
export function textoRectificacion(original: string, fechaDefinitiva: string): string {
  return (
    `**Rectificación** del acta marcada como definitiva el ${fechaDefinitiva}. ` +
    `${MARCA_PENDIENTE} qué se corrige y por qué.]\n\n` +
    original
  )
}

/** ¿Quedan marcas «[Completa aquí…]» sin rellenar? */
export function quedanPendientes(texto: string): number {
  return texto.split(MARCA_PENDIENTE).length - 1
}

/** Lee de Supabase todo lo necesario para el acta (con la sesión de la secretaría). */
export async function leerDatosActa(asambleaId: string): Promise<DatosActa | null> {
  const [asamblea, participantes, delegaciones, puntos, inicio, turnos] = await Promise.all([
    supabase
      .from('asambleas')
      .select('titulo, tipo, lugar, fecha, hora_primera, hora_segunda, convocada_en, presidente, secretario, convocatoria_actual, iniciada_en, finalizada_en, asociaciones(nombre, cif)')
      .eq('id', asambleaId)
      .maybeSingle<DatosActa['asamblea'] & { asociaciones: DatosActa['asociacion'] | null }>(),
    supabase
      .from('participantes')
      .select('id, derecho_voto, presente, llegada_en, socios(numero_socio, nombre, apellidos)')
      .eq('asamblea_id', asambleaId)
      .returns<DatosActa['participantes']>(),
    supabase.from('delegaciones').select('representado_id, representante_id').eq('asamblea_id', asambleaId).returns<DatosActa['delegaciones']>(),
    supabase
      .from('puntos_orden')
      .select('id, orden, titulo, descripcion, requiere_votacion, materia, tipo_mayoria, votacion_secreta, estado, votos_si, votos_no, votos_abstencion, base_presentes_representados')
      .eq('asamblea_id', asambleaId)
      .order('orden')
      .returns<DatosActa['puntos']>(),
    supabase
      .from('registro_eventos')
      .select('detalle')
      .eq('asamblea_id', asambleaId)
      .eq('tipo', 'asamblea_iniciada')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle<{ detalle: DatosActa['quorumInicial'] }>(),
    supabase
      .from('turnos_palabra')
      .select('participante_id')
      .eq('asamblea_id', asambleaId)
      .in('estado', ['terminado', 'hablando'])
      .returns<{ participante_id: string }[]>(),
  ])
  if (!asamblea.data || !asamblea.data.asociaciones) return null
  const { asociaciones, ...datosAsamblea } = asamblea.data
  const nominales = (puntos.data ?? []).filter((p) => !p.votacion_secreta && p.estado === 'cerrado').map((p) => p.id)
  const votos = nominales.length
    ? await supabase.from('votos').select('punto_id, participante_id, opcion').in('punto_id', nominales).returns<DatosActa['votosNominales']>()
    : { data: [] }
  const participantesOrdenados = [...(participantes.data ?? [])].sort((x, y) =>
    (x.socios?.numero_socio ?? '').localeCompare(y.socios?.numero_socio ?? '', 'es', { numeric: true }),
  )
  return {
    asociacion: asociaciones,
    asamblea: datosAsamblea,
    participantes: participantesOrdenados,
    delegaciones: delegaciones.data ?? [],
    puntos: puntos.data ?? [],
    quorumInicial: inicio.data?.detalle ?? null,
    votosNominales: votos.data ?? [],
    intervenciones: new Set((turnos.data ?? []).map((t) => t.participante_id)).size,
  }
}
