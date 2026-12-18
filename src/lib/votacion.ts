import { useEffect, useState } from 'react'

import { resolverVotacion, type ResultadoVotacion, type TipoMayoria } from '../reglas'
import { supabase } from './supabase'
import { nombreCanal } from './canal'

export type Opcion = 'si' | 'no' | 'abstencion'
export type EstadoPunto = 'pendiente' | 'votando' | 'cerrado'

export const OPCIONES: { valor: Opcion; texto: string }[] = [
  { valor: 'si', texto: 'Sí' },
  { valor: 'no', texto: 'No' },
  { valor: 'abstencion', texto: 'Abstención' },
]

export function textoOpcion(opcion: Opcion): string {
  return OPCIONES.find((o) => o.valor === opcion)?.texto ?? opcion
}

/** Punto del orden del día con su votación, tal y como lo ven la sala y la pantalla grande. */
export interface PuntoVotacion {
  id: string
  orden: number
  titulo: string
  requiere_votacion: boolean
  tipo_mayoria: TipoMayoria
  votacion_secreta: boolean
  estado: EstadoPunto
  votos_emitidos: number
  votos_si: number | null
  votos_no: number | null
  votos_abstencion: number | null
  base_presentes_representados: number | null
  aprobado: boolean | null
  cerrado_en: string | null
}

const COLUMNAS =
  'id, orden, titulo, requiere_votacion, tipo_mayoria, votacion_secreta, estado, votos_emitidos, votos_si, votos_no, votos_abstencion, base_presentes_representados, aprobado, cerrado_en'

/** Orden del día de la asamblea, en tiempo real: el contador de votos y los resultados llegan solos. */
export function usePuntosVotacion(asambleaId: string) {
  const [puntos, setPuntos] = useState<PuntoVotacion[] | null>(null)

  useEffect(() => {
    let activo = true
    const recargar = () =>
      supabase
        .from('puntos_orden')
        .select(COLUMNAS)
        .eq('asamblea_id', asambleaId)
        .order('orden')
        .returns<PuntoVotacion[]>()
        .then(({ data }) => {
          if (activo) setPuntos(data ?? [])
        })
    recargar()
    const canal = supabase
      .channel(nombreCanal(`votaciones-${asambleaId}`))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'puntos_orden', filter: `asamblea_id=eq.${asambleaId}` }, () => {
        void recargar()
      })
      .subscribe()
    return () => {
      activo = false
      void supabase.removeChannel(canal)
    }
  }, [asambleaId])

  return puntos
}

/** El punto que se está votando ahora (como mucho hay uno). */
export function puntoAbierto(puntos: PuntoVotacion[]): PuntoVotacion | undefined {
  return puntos.find((p) => p.estado === 'votando')
}

/** El último punto votado (el que se cerró más tarde; no tiene por qué ser el de orden más alto). */
export function ultimoCerrado(puntos: PuntoVotacion[]): PuntoVotacion | undefined {
  return puntos
    .filter((p) => p.estado === 'cerrado' && p.cerrado_en)
    .sort((a, b) => (a.cerrado_en ?? '').localeCompare(b.cerrado_en ?? ''))
    .at(-1)
}

/** Resultado guardado de un punto cerrado, explicado con el motor de reglas. */
export function resultadoDe(p: {
  votos_si: number | null
  votos_no: number | null
  votos_abstencion: number | null
  base_presentes_representados: number | null
  tipo_mayoria: TipoMayoria
}): ResultadoVotacion | null {
  if (p.votos_si === null || p.votos_no === null || p.votos_abstencion === null || p.base_presentes_representados === null) return null
  return resolverVotacion({
    si: p.votos_si,
    no: p.votos_no,
    abstencion: p.votos_abstencion,
    presentesYRepresentados: p.base_presentes_representados,
    tipo: p.tipo_mayoria,
  })
}

/** «Han votado 7 de 12» (con 12 = presentes y representados con voto ahora mismo). */
export function textoParticipacion(emitidos: number, posibles: number): string {
  return `Han votado ${emitidos} de ${Math.max(emitidos, posibles)}`
}

export function nombreMayoria(tipo: TipoMayoria): string {
  return tipo === 'cualificada' ? 'Mayoría cualificada (más de la mitad de presentes y representados)' : 'Mayoría simple (más síes que noes)'
}

/** Lo que devuelve mi_votacion para el móvil del socio. */
export interface Votante {
  participante: string
  nombre: string
  yo: boolean
  ha_votado: boolean
}

export interface MiVotacion {
  punto: { id: string; orden: number; titulo: string; descripcion: string | null; tipo_mayoria: TipoMayoria; secreta: boolean } | null
  votantes: Votante[]
  ultimo: {
    orden: number
    titulo: string
    tipo_mayoria: TipoMayoria
    si: number
    no: number
    abstencion: number
    base: number
    aprobado: boolean
  } | null
}

/** Votos que se envían: uno por persona (el socio y cada representado). */
export function votosParaEnviar(votantes: Votante[], eleccion: Record<string, Opcion | undefined>): { participante: string; opcion: Opcion }[] {
  return votantes
    .filter((v) => !v.ha_votado && eleccion[v.participante])
    .map((v) => ({ participante: v.participante, opcion: eleccion[v.participante] as Opcion }))
}

/** Voto común: la misma opción para todos los que faltan por votar. */
export function eleccionComun(votantes: Votante[], opcion: Opcion): Record<string, Opcion> {
  return Object.fromEntries(votantes.filter((v) => !v.ha_votado).map((v) => [v.participante, opcion]))
}

/** Mensajes para los errores de abrir_votacion, emitir_votos y cerrar_votacion. */
export function mensajeVotacion(error: string): string {
  const mensajes: Record<string, string> = {
    sin_permiso: 'No tienes permiso para esta votación.',
    asamblea_no_iniciada: 'La asamblea tiene que estar constituida (en curso) para votar.',
    no_requiere_votacion: 'Este punto no lleva votación.',
    ya_votado: 'Ya hay un voto registrado: no se puede votar dos veces.',
    otra_abierta: 'Ya hay otra votación abierta. Ciérrala antes de abrir esta.',
    votacion_cerrada: 'La votación está cerrada.',
    no_presente: 'Tienes que estar registrado en la sala para votar.',
    sin_votos: 'Elige una opción antes de votar.',
    voto_no_valido: 'El voto no es válido. Vuelve a elegir la opción.',
    sin_derecho_voto: 'Según el censo no tienes derecho a voto.',
    no_representado: 'Solo puedes votar por los socios a los que representas.',
    no_abierta: 'Esta votación no está abierta.',
  }
  return mensajes[error] ?? 'No se ha podido completar. Inténtalo otra vez.'
}
