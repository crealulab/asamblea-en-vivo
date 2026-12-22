import { ALFABETO_CODIGO, LONGITUD_CODIGO } from './censo'

/** Respuesta de la función registrar_asistencia de la base de datos. */
export type RespuestaRegistro =
  | { ok: true; participante_id: string; nombre: string; derecho_voto: boolean }
  | { ok: false; error: CodigoError; quedan?: number; hasta?: string }

export type CodigoError =
  | 'sin_sesion'
  | 'enlace_no_valido'
  | 'registro_cerrado'
  | 'registro_no_abierto'
  | 'demasiados_intentos'
  | 'codigo_incorrecto'
  | 'codigo_ya_usado'

/** Datos públicos de la asamblea que ve el socio antes de escribir su código. */
export interface InfoAsamblea {
  titulo: string
  fecha: string
  hora_primera: string
  lugar: string | null
  asociacion: string
  tema: string
  logo_url: string | null
  estado: 'borrador' | 'convocada' | 'en_curso' | 'finalizada'
  /** La asociación deja delegar el voto desde el móvil. */
  delegacion_movil?: boolean
}

/** Quita espacios y guiones y pasa a mayúsculas: «abc 234» → «ABC234». */
export function normalizarCodigo(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/**
 * Comprueba el código en el móvil antes de enviarlo (ahorra intentos fallidos).
 * Devuelve el mensaje de error o null si el formato es correcto.
 */
export function problemaCodigo(texto: string): string | null {
  const codigo = normalizarCodigo(texto)
  if (codigo.length === 0) return 'Escribe el código de tu tarjeta.'
  if (codigo.length !== LONGITUD_CODIGO) return `El código tiene ${LONGITUD_CODIGO} caracteres (letras y números).`
  const raro = [...codigo].find((c) => !ALFABETO_CODIGO.includes(c))
  if (raro) {
    const pista: Record<string, string> = { '0': 'O', O: '0', '1': 'I', I: '1', L: '1' }
    return `El código no lleva «${raro}». Revisa la tarjeta${pista[raro] ? ` (los códigos no usan 0, O, 1, I ni L)` : ''}.`
  }
  return null
}

/** Mensaje claro para cada error que devuelve la base de datos. */
export function mensajeRegistro(respuesta: Extract<RespuestaRegistro, { ok: false }>, ahora: Date = new Date()): string {
  switch (respuesta.error) {
    case 'codigo_incorrecto':
      return `Ese código no es de esta asamblea. Revisa tu tarjeta.${
        respuesta.quedan === undefined ? '' : respuesta.quedan === 1 ? ' Te queda 1 intento.' : ` Te quedan ${respuesta.quedan} intentos.`
      }`
    case 'demasiados_intentos': {
      const minutos = respuesta.hasta ? Math.max(1, Math.ceil((new Date(respuesta.hasta).getTime() - ahora.getTime()) / 60000)) : 15
      return `Demasiados códigos incorrectos. Espera ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} o pide ayuda a la secretaría.`
    }
    case 'codigo_ya_usado':
      return 'Este código ya se ha usado en otro móvil. Si no has sido tú, avisa a la secretaría para que lo libere.'
    case 'registro_cerrado':
      return 'El registro de asistencia no está abierto ahora mismo.'
    case 'registro_no_abierto':
      return 'El registro de asistencia se abre en la sala el día de la asamblea. Si no puedes ir, pulsa «No puedo ir: delegar mi voto».'
    case 'enlace_no_valido':
      return 'Este enlace no corresponde a ninguna asamblea. Vuelve a escanear el QR de la sala.'
    case 'sin_sesion':
      return 'No se ha podido preparar el acceso en este móvil. Recarga la página.'
  }
}

/** Dirección que va dentro del QR. */
export function urlEntrada(origen: string, token: string): string {
  return `${origen.replace(/\/$/, '')}/a/${token}`
}
