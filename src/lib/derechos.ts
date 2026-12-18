import { supabase } from './supabase'

/** Respuesta de las funciones exportar_datos_socio y anonimizar_socio. */
export interface RespuestaDerechos {
  ok: boolean
  error?: 'sin_permiso' | 'ya_anonimizado' | 'asamblea_en_curso' | string
  datos?: unknown
}

export const NOMBRE_ANONIMIZADO = 'Socio anonimizado'

export function estaAnonimizado(nombre: string | undefined): boolean {
  return nombre === NOMBRE_ANONIMIZADO
}

/** Nombre del archivo descargado: sin el nombre del socio, solo su número y la fecha. */
export function nombreArchivoExportacion(numeroSocio: string, fecha = new Date()): string {
  const numero = numeroSocio.replace(/[^\p{L}\p{N}-]/gu, '') || 'socio'
  return `datos-socio-${numero}-${fecha.toISOString().slice(0, 10)}.json`
}

export function mensajeDerechos(error: string | undefined): string {
  switch (error) {
    case 'sin_permiso':
      return 'No tienes permiso para los datos de este socio.'
    case 'ya_anonimizado':
      return 'Este socio ya estaba anonimizado.'
    case 'asamblea_en_curso':
      return 'Este socio está en una asamblea en curso. Anonimízalo cuando termine.'
    default:
      return 'No se ha podido completar. Inténtalo otra vez.'
  }
}

/** Descarga en el navegador un JSON con todos los datos del socio (acceso y portabilidad, arts. 15 y 20 RGPD). */
export async function exportarDatosSocio(socioId: string, numeroSocio: string): Promise<RespuestaDerechos> {
  const { data, error } = await supabase.rpc('exportar_datos_socio', { p_socio: socioId })
  const respuesta = (data ?? { ok: false }) as RespuestaDerechos
  if (error || !respuesta.ok) return { ok: false, error: respuesta.error }

  const blob = new Blob([JSON.stringify(respuesta.datos, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivoExportacion(numeroSocio)
  enlace.click()
  URL.revokeObjectURL(url)
  return { ok: true }
}

/** Supresión (art. 17 RGPD): quita los datos personales del socio. Las actas definitivas no cambian. */
export async function anonimizarSocio(socioId: string): Promise<RespuestaDerechos> {
  const { data, error } = await supabase.rpc('anonimizar_socio', { p_socio: socioId })
  const respuesta = (data ?? { ok: false }) as RespuestaDerechos
  if (error) return { ok: false }
  return respuesta
}
