import { supabase } from './supabase'

export interface PuntoNotasIA {
  titulo: string
  notas: string
}

export interface RespuestaIA {
  ok: boolean
  textos?: string[]
  error?: string
}

export function iaDisponible(): boolean {
  return import.meta.env.VITE_IA_ACTIVA === '1'
}

/** Pide al servidor redactar deliberaciones. No recibe nombres ni datos de asistentes. */
export async function redactarDeliberacionesIA(asambleaId: string, puntos: PuntoNotasIA[]): Promise<RespuestaIA> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, error: 'No hay una sesión de secretaría activa.' }

  try {
    const respuesta = await fetch('/.netlify/functions/redactar-acta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ asambleaId, puntos }),
    })
    const cuerpo = (await respuesta.json()) as RespuestaIA
    if (!respuesta.ok || !cuerpo.ok) return { ok: false, error: cuerpo.error ?? 'La IA no ha podido redactar el texto.' }
    return cuerpo
  } catch {
    return { ok: false, error: 'No se ha podido conectar con el servicio de IA.' }
  }
}

/** Sustituye las marcas "[Completa aquí…]" por textos redactados, en el mismo orden. */
export function aplicarRedaccionIA(texto: string, textos: string[]): string {
  let indice = 0
  return texto.replace(/\[Completa aquí[^\]]*\]/g, () => {
    const redaccion = textos[indice]
    indice += 1
    return redaccion?.trim() || '[Completa aquí redacta esta deliberación]'
  })
}
