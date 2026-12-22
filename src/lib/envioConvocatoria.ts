import { supabase } from './supabase'

export interface RespuestaEnvio {
  ok: boolean
  error?: string
  /** false en la asociación de demostración o si aún no hay servicio de correo configurado. */
  enviado?: boolean
  motivo?: 'demostracion' | 'sin_configurar'
  destinatarios?: number
  vistaPrevia?: { para: string; asunto: string; texto: string }
}

/** Pide a la función de Netlify que envíe la convocatoria (a todos, o solo a un participante para reenviar su código). */
export async function enviarConvocatoria(asambleaId: string, participanteId?: string): Promise<RespuestaEnvio> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, error: 'No hay una sesión de secretaría activa.' }
  try {
    const respuesta = await fetch('/.netlify/functions/enviar-convocatoria', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ asambleaId, participanteId }),
    })
    const cuerpo = (await respuesta.json()) as RespuestaEnvio
    return respuesta.ok ? cuerpo : { ok: false, error: cuerpo.error ?? 'No se ha podido enviar.' }
  } catch {
    return { ok: false, error: 'No se ha podido conectar con el servicio de envío. En local, arráncalo con «npx netlify dev».' }
  }
}

/** Frase para la secretaría tras pedir el envío. */
export function mensajeEnvio(r: RespuestaEnvio, reenvio: boolean): string {
  if (!r.ok) return r.error ?? 'No se ha podido enviar.'
  const n = r.destinatarios ?? 0
  if (!r.enviado) {
    return r.motivo === 'demostracion'
      ? `Modo demostración: no se envía nada. Así le llegaría a ${n === 1 ? 'este socio' : `cada uno de los ${n} socios con email`}:`
      : 'El envío de correos aún no está configurado (faltan la clave de Brevo y el remitente en Netlify). Así sería el correo:'
  }
  return reenvio ? 'Código reenviado por email.' : `Convocatoria enviada a ${n} ${n === 1 ? 'socio' : 'socios'}.`
}
