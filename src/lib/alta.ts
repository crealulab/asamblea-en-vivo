/**
 * Alta autónoma de una asociación (hito 17): validaciones del formulario, fuerza de la contraseña,
 * mensajes de error y pasos del asistente de primeros pasos. Todo son funciones puras con tests.
 */

/** Versión de las condiciones de uso y del contrato de encargado (página /condiciones). Se guarda al aceptar. */
export const VERSION_CONDICIONES = '2026-12-22'

export const LONGITUD_MINIMA_CONTRASENA = 10

export interface DatosAlta {
  nombre: string
  email: string
  contrasena: string
  repetir: string
  acepta: boolean
}

export type ErroresAlta = Partial<Record<keyof DatosAlta, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validarAlta(d: DatosAlta): ErroresAlta {
  const errores: ErroresAlta = {}
  if (d.nombre.trim().length < 2) errores.nombre = 'Escribe tu nombre.'
  if (!EMAIL.test(d.email.trim())) errores.email = 'Escribe un email válido.'
  if (d.contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
    errores.contrasena = `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`
  }
  if (d.repetir !== d.contrasena) errores.repetir = 'Las dos contraseñas no coinciden.'
  if (!d.acepta) errores.acepta = 'Para darte de alta tienes que aceptar las condiciones.'
  return errores
}

/** Validación de la contraseña nueva (recuperación). */
export function validarContrasenaNueva(contrasena: string, repetir: string): string | null {
  if (contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
    return `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`
  }
  if (contrasena !== repetir) return 'Las dos contraseñas no coinciden.'
  return null
}

export interface FuerzaContrasena {
  /** 0 = vacía o muy corta, 4 = muy buena. */
  nivel: 0 | 1 | 2 | 3 | 4
  texto: string
}

/** Medidor sencillo: longitud y variedad de caracteres. Orientativo, no sustituye a una contraseña única. */
export function fuerzaContrasena(contrasena: string): FuerzaContrasena {
  if (contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
    return { nivel: contrasena.length === 0 ? 0 : 1, texto: contrasena.length === 0 ? '' : 'Demasiado corta' }
  }
  const tipos = [/[a-zñ]/, /[A-ZÑ]/, /\d/, /[^\p{L}\d]/u].filter((r) => r.test(contrasena)).length
  const puntos = tipos + (contrasena.length >= 14 ? 1 : 0) + (contrasena.length >= 20 ? 1 : 0)
  if (puntos >= 5) return { nivel: 4, texto: 'Muy buena' }
  if (puntos >= 4) return { nivel: 3, texto: 'Buena' }
  if (puntos >= 2) return { nivel: 2, texto: 'Aceptable' }
  return { nivel: 1, texto: 'Débil: mezcla letras, números y símbolos' }
}

/** Limpia el nombre de la asociación como lo hace la base de datos (espacios sobrantes fuera). */
export function limpiarNombreAsociacion(nombre: string): string {
  return nombre.replace(/\s+/g, ' ').trim()
}

export function validarNombreAsociacion(nombre: string): string | null {
  const limpio = limpiarNombreAsociacion(nombre)
  if (limpio.length < 3) return 'El nombre debe tener al menos 3 caracteres.'
  if (limpio.length > 120) return 'El nombre no puede tener más de 120 caracteres.'
  return null
}

/** Errores de Supabase Auth al registrarse, en español y sin revelar si un email ya tiene cuenta. */
export function mensajeErrorRegistro(mensaje: string): string {
  const m = mensaje.toLowerCase()
  if (m.includes('password')) return `La contraseña no es válida: usa al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`
  if (m.includes('email') && m.includes('invalid')) return 'El email no es válido.'
  if (m.includes('rate limit') || m.includes('too many')) {
    return 'Se han pedido demasiados correos en poco tiempo. Espera un rato y vuelve a probar.'
  }
  if (m.includes('fetch') || m.includes('network')) return 'No hay conexión con el servidor. Revisa internet.'
  return 'No se ha podido completar el alta. Inténtalo de nuevo.'
}

/** Respuesta de la función crear_mi_asociacion. */
export function mensajeCrearAsociacion(error: string | undefined): string {
  switch (error) {
    case 'email_sin_confirmar':
      return 'Antes tienes que confirmar tu email con el enlace que te hemos enviado.'
    case 'ya_tiene_asociacion':
      return 'Esta cuenta ya es secretaría de una asociación.'
    case 'nombre_no_valido':
      return 'El nombre debe tener entre 3 y 120 caracteres.'
    case 'condiciones_no_aceptadas':
      return 'Tienes que aceptar las condiciones de uso.'
    case 'sin_sesion':
      return 'Tu sesión ha caducado. Vuelve a entrar.'
    default:
      return 'No se ha podido crear la asociación. Inténtalo de nuevo.'
  }
}

// ---------------------------------------------------------------------------
// Asistente de primeros pasos
// ---------------------------------------------------------------------------

export interface DatosPrimerosPasos {
  asociacionId: string
  tema: string
  logoUrl: string | null
  /** La secretaría ha abierto o guardado la configuración de reglas. */
  reglasRevisadas: boolean
  /** Id de la asamblea más reciente, o null si no hay ninguna. */
  primeraAsambleaId: string | null
  /** Socios guardados en el censo de la asociación. */
  socios: number
}

export interface PasoInicial {
  clave: 'identidad' | 'reglas' | 'asamblea' | 'censo'
  titulo: string
  texto: string
  enlace: string
  hecho: boolean
}

/**
 * Los cuatro pasos, en el orden en que se pueden hacer: el censo se importa dentro de una asamblea,
 * así que va después de crearla. Cada uno se marca solo según los datos.
 */
export function pasosPrimerosPasos(d: DatosPrimerosPasos): PasoInicial[] {
  return [
    {
      clave: 'identidad',
      titulo: 'Identidad',
      texto: 'Sube el logo de la asociación y elige uno de los cinco temas de color.',
      enlace: '/admin/configuracion',
      hecho: Boolean(d.logoUrl) || d.tema !== 'crealu',
    },
    {
      clave: 'reglas',
      titulo: 'Reglas',
      texto: 'Revisa el quórum, las delegaciones y los plazos. Por defecto son los de la ley; cámbialos si tus estatutos dicen otra cosa.',
      enlace: '/admin/configuracion',
      hecho: d.reglasRevisadas,
    },
    {
      clave: 'asamblea',
      titulo: 'Primera asamblea',
      texto: 'Crea la asamblea con su fecha, sus convocatorias y el orden del día.',
      enlace: '/admin/asambleas/nueva',
      hecho: d.primeraAsambleaId !== null,
    },
    {
      clave: 'censo',
      titulo: 'Censo',
      texto: 'Importa la lista de socios desde una hoja de cálculo (CSV) y genera sus códigos.',
      enlace: d.primeraAsambleaId ? `/admin/asambleas/${d.primeraAsambleaId}/censo` : '/admin/asambleas/nueva',
      hecho: d.socios > 0,
    },
  ]
}

export function quedanPasos(pasos: PasoInicial[]): number {
  return pasos.filter((p) => !p.hecho).length
}

/** Clave del navegador donde se recuerda que la secretaría ya revisó las reglas. */
export const claveReglasRevisadas = (asociacionId: string) => `asamblea:reglas-revisadas:${asociacionId}`
