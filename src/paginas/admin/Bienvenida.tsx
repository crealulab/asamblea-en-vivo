import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

import PaginaSimple, { claseBotonPrincipal, claseCampo } from '../../componentes/PaginaSimple'
import { limpiarNombreAsociacion, mensajeCrearAsociacion, validarNombreAsociacion, VERSION_CONDICIONES } from '../../lib/alta'
import { useSesion } from '../../lib/sesion'
import { supabase } from '../../lib/supabase'

/**
 * Primera pantalla tras confirmar el email: la secretaría nueva crea su asociación.
 * La crea la función crear_mi_asociacion(), que comprueba en el servidor el email confirmado y todo lo demás.
 */
export default function Bienvenida() {
  const { sesion, perfil, salir, recargarPerfil } = useSesion()
  const navegar = useNavigate()
  const yaAcepto = sesion?.user.user_metadata?.condiciones === VERSION_CONDICIONES
  const [nombre, setNombre] = useState('')
  const [acepta, setAcepta] = useState(yaAcepto)
  const [error, setError] = useState<string | null>(null)
  const [creando, setCreando] = useState(false)

  if (perfil) return <Navigate to="/admin/primeros-pasos" replace />

  async function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const problema = validarNombreAsociacion(nombre) ?? (acepta ? null : mensajeCrearAsociacion('condiciones_no_aceptadas'))
    setError(problema)
    if (problema) return
    setCreando(true)
    const { data, error: errorRpc } = await supabase.rpc('crear_mi_asociacion', {
      p_nombre: limpiarNombreAsociacion(nombre),
      p_version_condiciones: VERSION_CONDICIONES,
    })
    const r = data as { ok: boolean; error?: string } | null
    if (errorRpc || !r?.ok) {
      setCreando(false)
      setError(mensajeCrearAsociacion(r?.error))
      return
    }
    await recargarPerfil()
    setCreando(false)
    navegar('/admin/primeros-pasos', { replace: true })
  }

  return (
    <PaginaSimple>
      <p className="text-sm font-semibold uppercase tracking-wide text-verde">Email confirmado</p>
      <h1 className="mt-1 text-3xl font-extrabold">Bienvenida a Asamblea en vivo</h1>
      <p className="mt-2 text-tinta/70">Solo falta el nombre de tu asociación. Podrás cambiar el resto (logo, colores y reglas) después.</p>

      <form onSubmit={crear} noValidate className="mt-8 space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
        <div>
          <label htmlFor="nombre-asociacion" className="block font-semibold">
            Nombre de la asociación
          </label>
          <input
            id="nombre-asociacion"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={140}
            placeholder="Por ejemplo: Asociación Cultural La Encina"
            className={claseCampo}
          />
          <p className="mt-1 text-sm text-tinta/70">Tal y como aparecerá en las convocatorias y en las actas.</p>
        </div>
        {!yaAcepto && (
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-1 h-5 w-5 accent-verde" />
            <span>
              Acepto las{' '}
              <Link to="/condiciones" target="_blank" className="font-semibold text-verde underline">
                condiciones de uso
              </Link>{' '}
              y el{' '}
              <Link to="/privacidad" target="_blank" className="font-semibold text-verde underline">
                tratamiento de datos
              </Link>
              .
            </span>
          </label>
        )}
        {error && (
          <p className="rounded-xl bg-naranja/10 p-3 text-sm font-medium text-naranja" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={creando} className={claseBotonPrincipal}>
          {creando ? 'Creando…' : 'Crear mi asociación'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-tinta/70">
        ¿No es tu cuenta?{' '}
        <button type="button" onClick={() => void salir()} className="font-semibold text-verde underline">
          Cerrar sesión
        </button>
      </p>
    </PaginaSimple>
  )
}
