import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'

import BotonInstalar from '../../componentes/BotonInstalar'
import Logo from '../../componentes/Logo'
import { COLUMNAS_ASOCIACION, type FilaAsociacion } from '../../lib/asociacion'
import type { ContextoAdmin } from '../../lib/contextoAdmin'
import { useSesion } from '../../lib/sesion'
import { supabase } from '../../lib/supabase'
import { aplicarMarca } from '../../lib/marca'

const claseEnlace = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 font-medium ${isActive ? 'bg-crema text-tinta' : 'text-crema/80 hover:text-crema'}`

async function leerAsociacion(id: string): Promise<{ asociacion: FilaAsociacion | null; error: string | null }> {
  // La regla RLS «secretaria lee su asociacion» solo deja leer la propia.
  const { data, error } = await supabase.from('asociaciones').select(COLUMNAS_ASOCIACION).eq('id', id).single<FilaAsociacion>()
  if (error) return { asociacion: null, error: 'No se ha podido cargar la asociación. Recarga la página.' }
  return { asociacion: data, error: null }
}

/** Cabecera y menú comunes a todas las pantallas de la secretaría. Carga la asociación una vez. */
export default function PlantillaAdmin() {
  const { perfil, salir } = useSesion()
  const [asociacion, setAsociacion] = useState<FilaAsociacion | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Lee la asociación de la secretaría. Se usa al entrar y después de guardar cambios.
  const recargarAsociacion = useCallback(async () => {
    if (!perfil) return
    const resultado = await leerAsociacion(perfil.asociacion_id)
    setError(resultado.error)
    setAsociacion(resultado.asociacion)
  }, [perfil])

  useEffect(() => {
    if (!perfil) return
    let activo = true
    leerAsociacion(perfil.asociacion_id).then((resultado) => {
      if (!activo) return
      setError(resultado.error)
      setAsociacion(resultado.asociacion)
    })
    return () => {
      activo = false
    }
  }, [perfil])

  useEffect(() => {
    if (asociacion) aplicarMarca(asociacion.tema)
  }, [asociacion])

  const contexto: ContextoAdmin | null = asociacion ? { asociacion, recargarAsociacion } : null

  return (
    <div className="min-h-dvh">
      <a href="#contenido-admin" className="skip-link">Saltar al contenido</a>
      <header className="fondo-oscuro bg-tinta px-4 py-3 sm:px-8 print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3">
          <Link to="/admin" aria-label="Inicio de la secretaría">
            <Logo claro logoUrl={asociacion?.logo_url} nombre={asociacion?.nombre} />
          </Link>
          <nav aria-label="Secretaría" className="flex gap-1">
            <NavLink to="/admin" end className={claseEnlace}>
              Inicio
            </NavLink>
            <NavLink to="/admin/socios" className={claseEnlace}>
              Socios
            </NavLink>
            <NavLink to="/admin/historial" className={claseEnlace}>
              Historial
            </NavLink>
            <NavLink to="/admin/configuracion" className={claseEnlace}>
              Configuración
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-crema/80">
            <span className="hidden sm:inline">{perfil?.nombre}</span>
            <BotonInstalar />
            <button
              type="button"
              onClick={() => void salir()}
              className="rounded-lg border border-crema/30 px-3 py-1.5 font-medium text-crema hover:bg-crema/10"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main id="contenido-admin" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8 sm:px-8 print:max-w-none print:p-0">
        {error && (
          <p className="rounded-xl bg-naranja/10 p-4 font-medium text-naranja" role="alert">
            {error}
          </p>
        )}
        {!error && !contexto && <p role="status" className="text-tinta/70">Cargando la asociación…</p>}
        {contexto && <Outlet context={contexto} />}
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-8 text-sm text-tinta/70 sm:px-8 print:hidden">
        <Link to="/privacidad" className="font-semibold underline hover:text-tinta">
          Privacidad y protección de datos
        </Link>
      </footer>
    </div>
  )
}
