import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'

import PaginaSimple, { claseBotonPrincipal, claseCampo } from '../../componentes/PaginaSimple'
import { fuerzaContrasena, mensajeErrorRegistro, validarAlta, VERSION_CONDICIONES, type ErroresAlta } from '../../lib/alta'
import { supabase } from '../../lib/supabase'

const COLOR_FUERZA = ['bg-tinta/10', 'bg-naranja', 'bg-ambar', 'bg-verde/70', 'bg-verde']

/** Alta de una secretaría nueva: cuenta con email y contraseña. La asociación se crea después de confirmar el email. */
export default function Alta() {
  const [datos, setDatos] = useState({ nombre: '', email: '', contrasena: '', repetir: '', acepta: false })
  const [errores, setErrores] = useState<ErroresAlta>({})
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const fuerza = fuerzaContrasena(datos.contrasena)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    const encontrados = validarAlta(datos)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true)
    const { error: errorAlta } = await supabase.auth.signUp({
      email: datos.email.trim(),
      password: datos.contrasena,
      options: {
        emailRedirectTo: `${window.location.origin}/admin/bienvenida`,
        data: { nombre: datos.nombre.trim(), condiciones: VERSION_CONDICIONES },
      },
    })
    setEnviando(false)
    if (errorAlta) {
      setError(mensajeErrorRegistro(errorAlta.message))
      return
    }
    // Por seguridad, Supabase responde igual si el email ya tenía cuenta: no lo revelamos.
    setEnviado(true)
  }

  function campo(clave: 'nombre' | 'email' | 'contrasena' | 'repetir') {
    return {
      id: `alta-${clave}`,
      value: datos[clave],
      onChange: (e: ChangeEvent<HTMLInputElement>) => setDatos((d) => ({ ...d, [clave]: e.target.value })),
      'aria-invalid': Boolean(errores[clave]),
      'aria-describedby': errores[clave] ? `alta-${clave}-error` : undefined,
      className: claseCampo,
    }
  }

  function mostrarError(clave: keyof ErroresAlta) {
    return errores[clave] ? (
      <p id={`alta-${clave}-error`} className="mt-1 text-sm font-medium text-naranja">
        {errores[clave]}
      </p>
    ) : null
  }

  if (enviado) {
    return (
      <PaginaSimple>
        <div className="rounded-2xl bg-verde/10 p-6" role="status">
          <p className="text-sm font-semibold uppercase tracking-wide text-verde">Casi está</p>
          <h1 className="mt-1 text-2xl font-extrabold">Revisa tu correo</h1>
          <p className="mt-3 text-tinta/80">
            Te hemos enviado un enlace a <strong>{datos.email.trim()}</strong>. Ábrelo para confirmar tu email: después podrás crear
            tu asociación y empezar.
          </p>
          <p className="mt-3 text-sm text-tinta/70">
            Si no llega en unos minutos, mira en la carpeta de correo no deseado. Si ya tenías cuenta,{' '}
            <Link to="/admin/entrar" className="font-semibold text-verde underline">
              entra
            </Link>{' '}
            o{' '}
            <Link to="/recuperar-contrasena" className="font-semibold text-verde underline">
              recupera tu contraseña
            </Link>
            .
          </p>
        </div>
      </PaginaSimple>
    )
  }

  return (
    <PaginaSimple>
      <h1 className="text-3xl font-extrabold">Da de alta tu asociación</h1>
      <p className="mt-2 text-tinta/70">
        Crea la cuenta de la secretaría. Es gratis para la demo y no necesitas instalar nada.
      </p>

      <form onSubmit={enviar} noValidate className="mt-8 space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
        <div>
          <label htmlFor="alta-nombre" className="block font-semibold">
            Tu nombre
          </label>
          <input {...campo('nombre')} autoComplete="name" />
          {mostrarError('nombre')}
        </div>
        <div>
          <label htmlFor="alta-email" className="block font-semibold">
            Email
          </label>
          <input {...campo('email')} type="email" autoComplete="email" />
          {mostrarError('email')}
        </div>
        <div>
          <label htmlFor="alta-contrasena" className="block font-semibold">
            Contraseña
          </label>
          <input {...campo('contrasena')} type="password" autoComplete="new-password" />
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={`h-1.5 flex-1 rounded-full ${fuerza.nivel >= n ? COLOR_FUERZA[fuerza.nivel] : 'bg-tinta/10'}`} />
            ))}
          </div>
          <p className="mt-1 text-sm text-tinta/70" aria-live="polite">
            {fuerza.texto ? `Seguridad: ${fuerza.texto}.` : 'Al menos 10 caracteres.'}
          </p>
          {mostrarError('contrasena')}
        </div>
        <div>
          <label htmlFor="alta-repetir" className="block font-semibold">
            Repite la contraseña
          </label>
          <input {...campo('repetir')} type="password" autoComplete="new-password" />
          {mostrarError('repetir')}
        </div>
        <div>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={datos.acepta}
              onChange={(e) => setDatos((d) => ({ ...d, acepta: e.target.checked }))}
              aria-invalid={Boolean(errores.acepta)}
              aria-describedby={errores.acepta ? 'alta-acepta-error' : undefined}
              className="mt-1 h-5 w-5 accent-verde"
            />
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
          {mostrarError('acepta')}
        </div>

        {error && (
          <p className="rounded-xl bg-naranja/10 p-3 text-sm font-medium text-naranja" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={enviando} className={claseBotonPrincipal}>
          {enviando ? 'Creando la cuenta…' : 'Crear la cuenta'}
        </button>
      </form>

      <p className="mt-6 text-center">
        ¿Ya tienes cuenta?{' '}
        <Link to="/admin/entrar" className="font-semibold text-verde underline">
          Entra
        </Link>
      </p>
    </PaginaSimple>
  )
}
