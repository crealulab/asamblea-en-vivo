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

/** Punto del acta cuya deliberación sigue con la marca «[Completa aquí…]». */
export interface DeliberacionPendiente {
  numero: number
  titulo: string
}

/** Redacción de la IA para un punto concreto, identificado por su número. */
export interface RedaccionPunto {
  numero: number
  texto: string
}

const TITULO_PUNTO = /^### (\d+)\.\s*(.*)$/
const DELIBERACION_PENDIENTE = /^\*Deliberaciones:\*\s*\[Completa aquí[^\]]*\]\s*$/

export function iaDisponible(): boolean {
  return import.meta.env.VITE_IA_ACTIVA === '1'
}

/**
 * Puntos cuya deliberación aún no se ha escrito. Solo mira las líneas «*Deliberaciones:* [Completa aquí…]»
 * de cada «### N.»: el resto de marcas (lugar, presidencia, secretaría) no son cosa de la IA.
 */
export function deliberacionesPendientes(texto: string): DeliberacionPendiente[] {
  const pendientes: DeliberacionPendiente[] = []
  let actual: DeliberacionPendiente | null = null
  for (const linea of texto.split('\n')) {
    const titulo = TITULO_PUNTO.exec(linea)
    if (titulo) {
      actual = { numero: Number(titulo[1]), titulo: titulo[2].trim() }
    } else if (linea.startsWith('## ')) {
      actual = null
    } else if (actual && DELIBERACION_PENDIENTE.test(linea)) {
      pendientes.push(actual)
      actual = null
    }
  }
  return pendientes
}

/**
 * Pone cada redacción en la línea de deliberaciones de SU punto (por número, no por orden de marcas).
 * Las deliberaciones ya escritas a mano y las demás marcas no se tocan.
 */
export function aplicarRedaccionIA(texto: string, redacciones: RedaccionPunto[]): string {
  const porNumero = new Map(redacciones.map((r) => [r.numero, r.texto.trim()]))
  let numeroActual: number | null = null
  return texto
    .split('\n')
    .map((linea) => {
      const titulo = TITULO_PUNTO.exec(linea)
      if (titulo) {
        numeroActual = Number(titulo[1])
        return linea
      }
      if (linea.startsWith('## ')) {
        numeroActual = null
        return linea
      }
      if (numeroActual !== null && DELIBERACION_PENDIENTE.test(linea)) {
        const redaccion = porNumero.get(numeroActual)
        numeroActual = null
        return redaccion ? `*Deliberaciones:* ${redaccion}` : linea
      }
      return linea
    })
    .join('\n')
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
