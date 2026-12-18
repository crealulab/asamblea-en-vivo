import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import PaginaSimple, { claseBotonPrincipal, claseCampo } from '../../componentes/PaginaSimple'
import { fuerzaContrasena, validarContrasenaNueva } from '../../lib/alta'
import { useSesion } from '../../lib/sesion'
import { supabase } from '../../lib/supabase'

/**
 * Llega aquí desde el enlace del correo de recuperación. Supabase abre una sesión temporal
 * al leer el enlace, y con ella se puede cambiar la contraseña.
 */
export default function NuevaContrasena() {
  const { cargando, sesion } = useSesion()
  const navegar = useNavigate()
  const [contrasena, setContrasena] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const fuerza = fuerzaContrasena(contrasena)

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const problema = validarContrasenaNueva(contrasena, repetir)
    setError(problema)
    if (problema) return
    setGuardando(true)
    const { error: errorCambio } = await supabase.auth.updateUser({ password: contrasena })
    setGuardando(false)
    if (errorCambio) {
      setError('No se ha podido cambiar la contraseña. Pide otro enlace: puede que haya caducado.')
      return
    }
    navegar('/admin', { replace: true })
  }

  if (cargando) return <p className="p-8 text-tinta/70" role="status">Comprobando el enlace…</p>

  return (
    <PaginaSimple>
      <h1 className="text-3xl font-extrabold">Elige una contraseña nueva</h1>
      {!sesion || sesion.user.is_anonymous ? (
        <p className="mt-6 rounded-2xl bg-ambar/15 p-5" role="alert">
          El enlace no es válido o ha caducado.{' '}
          <Link to="/recuperar-contrasena" className="font-semibold text-verde underline">
            Pide otro
          </Link>
          .
        </p>
      ) : (
        <form onSubmit={guardar} noValidate className="mt-8 space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <div>
            <label htmlFor="nueva-contrasena" className="block font-semibold">
              Contraseña nueva
            </label>
            <input
              id="nueva-contrasena"
              type="password"
              autoComplete="new-password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              className={claseCampo}
            />
            <p className="mt-1 text-sm text-tinta/70" aria-live="polite">
              {fuerza.texto ? `Seguridad: ${fuerza.texto}.` : 'Al menos 10 caracteres.'}
            </p>
          </div>
          <div>
            <label htmlFor="repetir-contrasena" className="block font-semibold">
              Repítela
            </label>
            <input
              id="repetir-contrasena"
              type="password"
              autoComplete="new-password"
              value={repetir}
              onChange={(e) => setRepetir(e.target.value)}
              className={claseCampo}
            />
          </div>
          {error && (
            <p className="rounded-xl bg-naranja/10 p-3 text-sm font-medium text-naranja" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={guardando} className={claseBotonPrincipal}>
            {guardando ? 'Guardando…' : 'Guardar y entrar'}
          </button>
        </form>
      )}
    </PaginaSimple>
  )
}
