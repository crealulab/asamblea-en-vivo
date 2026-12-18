import { supabase } from './supabase'

/** Fila de una asamblea finalizada con lo necesario para el historial. */
export interface FilaHistorial {
  id: string
  titulo: string
  tipo: 'ordinaria' | 'extraordinaria'
  fecha: string
  convocatoria_actual: 'primera' | 'segunda'
  puntos_orden: { requiere_votacion: boolean; estado: 'pendiente' | 'votando' | 'cerrado'; aprobado: boolean | null }[]
  actas: { id: string; estado: 'borrador' | 'definitiva'; rectifica_a: string | null; creada_en: string }[]
  registro_eventos: {
    tipo: string
    detalle: { presentes?: number; representados?: number; censo_con_derecho?: number }
  }[]
}

export type EstadoActa = 'sin_acta' | 'borrador' | 'definitiva' | 'rectificacion_en_borrador' | 'rectificada'

export interface ResumenHistorial {
  id: string
  titulo: string
  tipo: 'ordinaria' | 'extraordinaria'
  fecha: string
  anio: number
  convocatoria: 'primera' | 'segunda'
  aprobados: number
  rechazados: number
  sinVotar: number
  /** Presentes y representados con voto al finalizar (null si no consta). */
  asistencia: { presentes: number; representados: number; censo: number } | null
  estadoActa: EstadoActa
}

export const NOMBRE_ESTADO_ACTA: Record<EstadoActa, string> = {
  sin_acta: 'Sin acta',
  borrador: 'Acta en borrador',
  definitiva: 'Acta definitiva',
  rectificacion_en_borrador: 'Rectificación en borrador',
  rectificada: 'Acta rectificada',
}

/** Estado del acta mirando todas sus versiones (libro de actas). */
export function estadoActa(actas: FilaHistorial['actas']): EstadoActa {
  if (actas.length === 0) return 'sin_acta'
  const ordenadas = [...actas].sort((a, b) => a.creada_en.localeCompare(b.creada_en))
  const ultima = ordenadas.at(-1)!
  if (ultima.estado === 'borrador') return ultima.rectifica_a ? 'rectificacion_en_borrador' : 'borrador'
  return ultima.rectifica_a ? 'rectificada' : 'definitiva'
}

export function resumirHistorial(fila: FilaHistorial): ResumenHistorial {
  const conVotacion = fila.puntos_orden.filter((p) => p.requiere_votacion)
  const cierre = fila.registro_eventos.find((evento) => evento.tipo === 'asamblea_finalizada')?.detalle
  return {
    id: fila.id,
    titulo: fila.titulo,
    tipo: fila.tipo,
    fecha: fila.fecha,
    anio: Number(fila.fecha.slice(0, 4)),
    convocatoria: fila.convocatoria_actual,
    aprobados: conVotacion.filter((p) => p.estado === 'cerrado' && p.aprobado).length,
    rechazados: conVotacion.filter((p) => p.estado === 'cerrado' && p.aprobado === false).length,
    sinVotar: conVotacion.filter((p) => p.estado !== 'cerrado').length,
    asistencia:
      cierre && typeof cierre.presentes === 'number'
        ? { presentes: cierre.presentes, representados: cierre.representados ?? 0, censo: cierre.censo_con_derecho ?? 0 }
        : null,
    estadoActa: estadoActa(fila.actas),
  }
}

/** Quita tildes y mayúsculas para buscar «Asamblea» escribiendo «asamblea». */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Filtra por año (o todos) y por texto en el título. Deja la más reciente primero. */
export function filtrarHistorial(lista: ResumenHistorial[], filtro: { anio: number | null; texto: string }): ResumenHistorial[] {
  const buscado = normalizar(filtro.texto.trim())
  return lista
    .filter((a) => filtro.anio === null || a.anio === filtro.anio)
    .filter((a) => buscado === '' || normalizar(a.titulo).includes(buscado))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
}

/** Años con alguna asamblea, del más reciente al más antiguo. */
export function aniosDisponibles(lista: ResumenHistorial[]): number[] {
  return [...new Set(lista.map((a) => a.anio))].sort((a, b) => b - a)
}

/** «3 aprobados · 1 rechazado · 1 sin votar». */
export function textoAcuerdos(r: Pick<ResumenHistorial, 'aprobados' | 'rechazados' | 'sinVotar'>): string {
  const partes = [
    `${r.aprobados} ${r.aprobados === 1 ? 'aprobado' : 'aprobados'}`,
    `${r.rechazados} ${r.rechazados === 1 ? 'rechazado' : 'rechazados'}`,
  ]
  if (r.sinVotar > 0) partes.push(`${r.sinVotar} sin votar`)
  return partes.join(' · ')
}

/** Lee las asambleas finalizadas de la asociación (la secretaría solo ve las suyas por RLS). */
export async function leerHistorial(asociacionId: string): Promise<ResumenHistorial[] | null> {
  const { data, error } = await supabase
    .from('asambleas')
    .select(
      'id, titulo, tipo, fecha, convocatoria_actual, puntos_orden(requiere_votacion, estado, aprobado), actas(id, estado, rectifica_a, creada_en), registro_eventos(tipo, detalle)',
    )
    .eq('asociacion_id', asociacionId)
    .eq('estado', 'finalizada')
    .order('fecha', { ascending: false })
    .returns<FilaHistorial[]>()
  if (error) return null
  return (data ?? []).map(resumirHistorial)
}
