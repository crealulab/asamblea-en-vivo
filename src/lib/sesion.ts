import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

/** Fila de «perfiles_secretaria» del usuario que ha iniciado sesión. */
export interface PerfilSecretaria {
  user_id: string
  asociacion_id: string
  nombre: string
}

export interface EstadoSesion {
  /** true mientras se comprueba si ya había una sesión guardada en el navegador. */
  cargando: boolean
  sesion: Session | null
  /** null si el usuario no es secretaría de ninguna asociación. */
  perfil: PerfilSecretaria | null
  entrar: (email: string, contrasena: string) => Promise<string | null>
  salir: () => Promise<void>
  /** Vuelve a leer el perfil (por ejemplo, después de crear la asociación). */
  recargarPerfil: () => Promise<void>
}

export const ContextoSesion = createContext<EstadoSesion | null>(null)

/** Hook para leer la sesión desde cualquier pantalla. */
export function useSesion(): EstadoSesion {
  const valor = useContext(ContextoSesion)
  if (!valor) throw new Error('useSesion debe usarse dentro de <ProveedorSesion>')
  return valor
}

/** Traduce los errores de Supabase Auth a mensajes claros en español. */
export function mensajeErrorEntrada(mensaje: string): string {
  const m = mensaje.toLowerCase()
  if (m.includes('invalid login credentials')) return 'El email o la contraseña no son correctos.'
  if (m.includes('email not confirmed')) return 'Esta cuenta aún no ha confirmado su email.'
  if (m.includes('fetch') || m.includes('network')) return 'No hay conexión con el servidor. Revisa internet y el archivo .env.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.'
  return 'No se ha podido iniciar sesión. Inténtalo de nuevo.'
}
