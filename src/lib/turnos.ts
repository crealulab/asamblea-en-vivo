import { useEffect, useState } from 'react'

import { supabase } from './supabase'
import { nombreCanal } from './canal'

/** Turno de palabra tal y como lo ven la sala y la proyección (con la sesión de la secretaría). */
export interface Turno {
  id: string
  estado: 'pedido' | 'hablando' | 'terminado' | 'retirado' | 'saltado'
  pedido_en: string
  inicio_en: string | null
  fin_en: string | null
  participantes: { simulado: boolean; socios: { numero_socio: string; nombre: string; apellidos: string } | null } | null
}

/** Cola en orden de petición y quién tiene la palabra. */
export function colaDeTurnos(turnos: Turno[]): { hablando: Turno | undefined; cola: Turno[]; intervenciones: number } {
  return {
    hablando: turnos.find((t) => t.estado === 'hablando'),
    cola: turnos.filter((t) => t.estado === 'pedido').sort((a, b) => a.pedido_en.localeCompare(b.pedido_en)),
    intervenciones: turnos.filter((t) => t.estado === 'terminado' || t.estado === 'hablando').length,
  }
}

/** En la proyección solo el nombre de pila y el número de socio. */
export function nombreCorto(t: Turno): string {
  const s = t.participantes?.socios
  return s ? `${s.nombre} (n.º ${s.numero_socio})` : 'Socio'
}

export type FaseCronometro = 'normal' | 'ultimo-minuto' | 'pasado'

/** Tiempo de la intervención: normal, último minuto (ámbar) o pasado de tiempo (naranja). */
export function cronometro(inicio: string, ahora: number, minutos: number): { texto: string; fase: FaseCronometro; segundos: number } {
  const segundos = Math.max(0, Math.floor((ahora - new Date(inicio).getTime()) / 1000))
  const limite = minutos * 60
  const fase: FaseCronometro = segundos >= limite ? 'pasado' : segundos >= limite - 60 ? 'ultimo-minuto' : 'normal'
  const mm = String(Math.floor(segundos / 60)).padStart(2, '0')
  const ss = String(segundos % 60).padStart(2, '0')
  return { texto: `${mm}:${ss}`, fase, segundos }
}

export function mensajeTurno(error: string): string {
  switch (error) {
    case 'ya_pedido':
      return 'Ya has pedido la palabra. Espera tu turno.'
    case 'no_presente':
      return 'Solo puede pedir la palabra quien está en la sala.'
    case 'asamblea_no_iniciada':
      return 'Podrás pedir la palabra cuando empiece la asamblea.'
    case 'estado_no_valido':
      return 'Ese turno ya ha cambiado. La lista se actualiza sola.'
    case 'sin_candidatos':
      return 'No quedan socios simulados que puedan pedir la palabra.'
    default:
      return 'No se ha podido completar. Inténtalo otra vez.'
  }
}

/** Turnos de la asamblea en tiempo real. No se borran filas (Realtime no filtra los DELETE): cambian de estado. */
export function useTurnos(asambleaId: string) {
  const [turnos, setTurnos] = useState<Turno[] | null>(null)
  useEffect(() => {
    let activo = true
    const recargar = () =>
      supabase
        .from('turnos_palabra')
        .select('id, estado, pedido_en, inicio_en, fin_en, participantes(simulado, socios(numero_socio, nombre, apellidos))')
        .eq('asamblea_id', asambleaId)
        .returns<Turno[]>()
        .then(({ data }) => {
          if (activo) setTurnos(data ?? [])
        })
    void recargar()
    const canal = supabase
      .channel(nombreCanal(`turnos-${asambleaId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'turnos_palabra', filter: `asamblea_id=eq.${asambleaId}` }, () => {
        void recargar()
      })
      .subscribe()
    return () => {
      activo = false
      void supabase.removeChannel(canal)
    }
  }, [asambleaId])
  return turnos
}
