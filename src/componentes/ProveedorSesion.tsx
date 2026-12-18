import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'

import { supabase } from '../lib/supabase'
import { ContextoSesion, mensajeErrorEntrada, type PerfilSecretaria } from '../lib/sesion'

/**
 * Guarda la sesión de Supabase Auth y el perfil de secretaría, y los comparte con toda la app.
 * Supabase guarda la sesión en el almacenamiento local del navegador solo para funcionar
 * (no es una cookie de seguimiento), así que al recargar la página sigues dentro.
 */
export default function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<PerfilSecretaria | null>(null)
  const [cargando, setCargando] = useState(true)
  // Usuario para el que ya se ha leído el perfil: mientras no coincida con la sesión, se sigue «cargando»
  // (así una cuenta de secretaría no se manda un instante a /admin/bienvenida por no tener aún el perfil).
  const [perfilDe, setPerfilDe] = useState<string | null>(null)

  useEffect(() => {
    let activo = true

    async function cargarPerfil(nueva: Session | null) {
      if (!nueva) {
        setPerfil(null)
        return
      }
      // La regla RLS «cada usuario lee su perfil» solo devuelve la fila propia.
      const { data } = await supabase
        .from('perfiles_secretaria')
        .select('user_id, asociacion_id, nombre')
        .eq('user_id', nueva.user.id)
        .maybeSingle()
      if (activo) {
        setPerfil(data)
        setPerfilDe(nueva.user.id)
      }
    }

    supabase.auth.getSession().then(async ({ data }) => {
      if (!activo) return
      setSesion(data.session)
      await cargarPerfil(data.session)
      if (activo) setCargando(false)
    })

    // Se avisa al entrar, al salir y cuando Supabase renueva el token.
    const { data: suscripcion } = supabase.auth.onAuthStateChange((_evento, nueva) => {
      setSesion(nueva)
      // No se llama a Supabase dentro del aviso (puede bloquearse): se deja para el siguiente ciclo.
      setTimeout(() => {
        void cargarPerfil(nueva)
      }, 0)
    })

    return () => {
      activo = false
      suscripcion.subscription.unsubscribe()
    }
  }, [])

  async function entrar(email: string, contrasena: string): Promise<string | null> {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: contrasena })
    if (error) return mensajeErrorEntrada(error.message)
    const { data: fila } = await supabase
      .from('perfiles_secretaria')
      .select('user_id, asociacion_id, nombre')
      .eq('user_id', data.user.id)
      .maybeSingle()
    setSesion(data.session)
    setPerfil(fila)
    setPerfilDe(data.user.id)
    return null
  }

  async function recargarPerfil() {
    const { data } = await supabase.auth.getSession()
    if (!data.session) return
    const { data: fila } = await supabase
      .from('perfiles_secretaria')
      .select('user_id, asociacion_id, nombre')
      .eq('user_id', data.session.user.id)
      .maybeSingle()
    setPerfil(fila)
    setPerfilDe(data.session.user.id)
  }

  async function salir() {
    await supabase.auth.signOut()
    setSesion(null)
    setPerfil(null)
  }

  return (
    <ContextoSesion.Provider value={{ cargando: cargando || (sesion !== null && perfilDe !== sesion.user.id), sesion, perfil, entrar, salir, recargarPerfil }}>{children}</ContextoSesion.Provider>
  )
}
