import { useCallback, useEffect, useState } from 'react'

import type { EstadoAsamblea } from './asamblea'
import type { Convocatoria } from '../reglas'
import { supabase } from './supabase'
import { nombreCanal } from './canal'

/** Datos de la asamblea que necesitan la sala y la pantalla para proyectar. */
export interface AsambleaEnSala {
  titulo: string
  estado: EstadoAsamblea
  convocatoria_actual: Convocatoria
  fecha: string
  hora_primera: string
  hora_segunda: string
  iniciada_en: string | null
  token_qr: string
  registro_abierto_en: string | null
}

const COLUMNAS = 'titulo, estado, convocatoria_actual, fecha, hora_primera, hora_segunda, iniciada_en, token_qr, registro_abierto_en'

/** Lee la asamblea y la vuelve a leer cuando cambia (por ejemplo, al pasar a segunda convocatoria). */
export function useAsambleaEnSala(asambleaId: string) {
  const [asamblea, setAsamblea] = useState<AsambleaEnSala | null | undefined>(undefined)

  const recargar = useCallback(
    () =>
      supabase
        .from('asambleas')
        .select(COLUMNAS)
        .eq('id', asambleaId)
        .maybeSingle<AsambleaEnSala>()
        .then(({ data }) => setAsamblea(data)),
    [asambleaId],
  )

  useEffect(() => {
    recargar()
    const canal = supabase
      .channel(nombreCanal(`asamblea-${asambleaId}`))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'asambleas', filter: `id=eq.${asambleaId}` }, () => {
        void recargar()
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [asambleaId, recargar])

  return { asamblea, recargar }
}

/** Mensajes para los errores de iniciar_asamblea y pasar_a_segunda. */
export function mensajeConstitucion(error: string, hora?: string): string {
  switch (error) {
    case 'antes_de_hora':
      return `Todavía no es la hora${hora ? ` (a partir de las ${new Date(hora).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })})` : ''}.`
    case 'sin_quorum':
      return 'No hay quórum suficiente para constituir la asamblea en esta convocatoria.'
    case 'estado_no_valido':
      return 'La asamblea ya no está en un estado que permita este paso. Recarga la página.'
    case 'sin_permiso':
      return 'Esta cuenta no puede gestionar esta asamblea.'
    default:
      return 'No se ha podido completar. Inténtalo otra vez.'
  }
}
