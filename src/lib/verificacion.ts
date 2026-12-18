/**
 * Verificación de actas (hito 18): huella SHA-256 del texto y código corto para el QR.
 * La normalización es la MISMA que public.normalizar_acta() en la base de datos:
 * si cambia una, hay que cambiar la otra (lo comprueba npm run comprobar-supabase).
 */

/** Dirección pública de la app, la que va dentro del QR del acta. */
export const URL_PUBLICA = 'https://asamblea-en-vivo.netlify.app'

/** Saltos de línea LF, sin espacios ni tabuladores al final de cada línea y sin saltos de línea al final. */
export function normalizarActa(texto: string): string {
  return texto
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+(?=\n|$)/g, '')
    .replace(/\n+$/, '')
}

/** SHA-256 en hexadecimal del texto normalizado (crypto.subtle: en el navegador, sin enviar nada). */
export async function huellaActa(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(normalizarActa(texto))
  const resumen = await crypto.subtle.digest('SHA-256', datos)
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const ALFABETO = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/

/** «abcde-fghjk» o con espacios → «ABCDEFGHJK». */
export function limpiarCodigo(entrada: string): string {
  return entrada.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function codigoValido(codigo: string): boolean {
  return ALFABETO.test(limpiarCodigo(codigo))
}

/** «ABCDEFGHJK» → «ABCDE-FGHJK», más fácil de leer y dictar. */
export function formatearCodigo(codigo: string): string {
  const c = limpiarCodigo(codigo)
  return c.length === 10 ? `${c.slice(0, 5)}-${c.slice(5)}` : c
}

export function urlVerificacion(codigo: string): string {
  return `${URL_PUBLICA}/verificar/${limpiarCodigo(codigo)}`
}

/** Lo que devuelve la función pública verificar_acta(). Nunca incluye el texto del acta. */
export interface ResultadoVerificacion {
  ok: boolean
  error?: string
  asociacion?: string
  asamblea?: string
  fecha_asamblea?: string
  definitiva_en?: string
  hash?: string
  estado?: 'vigente' | 'rectificada'
  rectificada_por?: string | null
}
