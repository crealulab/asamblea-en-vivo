import { useEffect, useState } from 'react'

import { supabase } from './supabase'
import { nombreCanal } from './canal'

/** Participante tal y como lo ve la secretaría en la sala. */
export interface Asistente {
  id: string
  derecho_voto: boolean
  presente: boolean
  llegada_en: string | null
  auth_uid: string | null
  /** Llegada simulada en el modo ensayo (solo en la asociación de demostración). */
  simulado: boolean
  socios: { numero_socio: string; nombre: string; apellidos: string } | null
}

/** Delegación de voto (se registran en el hito 10; aquí solo se cuentan). */
export interface Delegacion {
  id: string
  representado_id: string
  representante_id: string
  /** papel: la registró la secretaría · movil: la autorizó el socio desde su móvil. */
  origen?: 'papel' | 'movil'
}

export interface ResumenAsistencia {
  total: number
  conVoto: number
  presentes: number
  presentesConVoto: number
}

export function resumirAsistencia(lista: Asistente[]): ResumenAsistencia {
  return {
    total: lista.length,
    conVoto: lista.filter((a) => a.derecho_voto).length,
    presentes: lista.filter((a) => a.presente).length,
    presentesConVoto: lista.filter((a) => a.presente && a.derecho_voto).length,
  }
}

function leerAsistentes(asambleaId: string) {
  return supabase
    .from('participantes')
    .select('id, derecho_voto, presente, llegada_en, auth_uid, simulado, socios(numero_socio, nombre, apellidos)')
    .eq('asamblea_id', asambleaId)
    .returns<Asistente[]>()
    .then(({ data }) =>
      [...(data ?? [])].sort((x, y) =>
        (x.socios?.numero_socio ?? '').localeCompare(y.socios?.numero_socio ?? '', 'es', { numeric: true }),
      ),
    )
}

/**
 * Lista de participantes que se actualiza sola (Supabase Realtime):
 * cuando un socio se registra desde su móvil, la pantalla de la secretaría y la proyectada lo ven al momento.
 */
export function useAsistentes(asambleaId: string) {
  const [asistentes, setAsistentes] = useState<Asistente[] | null>(null)

  useEffect(() => {
    let activo = true
    const recargar = () =>
      leerAsistentes(asambleaId).then((lista) => {
        if (activo) setAsistentes(lista)
      })
    recargar()
    const canal = supabase
      .channel(nombreCanal(`asistencia-${asambleaId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'participantes', filter: `asamblea_id=eq.${asambleaId}` }, () => {
        void recargar()
      })
      .subscribe()
    return () => {
      activo = false
      void supabase.removeChannel(canal)
    }
  }, [asambleaId])

  return asistentes
}

/** Delegaciones de la asamblea, también en tiempo real (cuentan para el quórum como representados). */
export function useDelegaciones(asambleaId: string) {
  const [delegaciones, setDelegaciones] = useState<Delegacion[] | null>(null)

  useEffect(() => {
    let activo = true
    const recargar = () =>
      supabase
        .from('delegaciones')
        .select('id, representado_id, representante_id, origen')
        .eq('asamblea_id', asambleaId)
        .returns<Delegacion[]>()
        .then(({ data }) => {
          if (activo) setDelegaciones(data ?? [])
        })
    recargar()
    const canal = supabase
      .channel(nombreCanal(`delegaciones-${asambleaId}`))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'delegaciones', filter: `asamblea_id=eq.${asambleaId}` }, () => {
        void recargar()
      })
      // Realtime no puede filtrar los borrados por columna (solo envía la clave primaria): se escuchan todos y se relee.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'delegaciones' }, () => {
        void recargar()
      })
      .subscribe()
    return () => {
      activo = false
      void supabase.removeChannel(canal)
    }
  }, [asambleaId])

  return delegaciones
}
