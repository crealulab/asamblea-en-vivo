import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import PaginaSimple, { claseBotonPrincipal, claseCampo } from '../../componentes/PaginaSimple'
import { mensajeErrorRegistro } from '../../lib/alta'
import { supabase } from '../../lib/supabase'

/** «¿Olvidaste tu contraseña?»: Supabase envía un enlace que lleva a /nueva-contrasena. */
export default function RecuperarContrasena() {
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Escribe un email válido.')
      return
    }
    setEnviando(true)
    const { error: errorEnvio } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/nueva-contrasena`,
    })
    setEnviando(false)
    if (errorEnvio) {
      setError(mensajeErrorRegistro(errorEnvio.message))
      return
    }
    // La respuesta es la misma tenga o no cuenta ese email: así no se revela quién está registrado.
    setEnviado(true)
  }

  return (
    <PaginaSimple>
      <h1 className="text-3xl font-extrabold">Recuperar la contraseña</h1>
      {enviado ? (
        <p className="mt-6 rounded-2xl bg-verde/10 p-6 text-tinta/80" role="status">
          Si <strong>{email.trim()}</strong> tiene una cuenta, le llegará un enlace para elegir una contraseña nueva. Mira también
          en el correo no deseado.
        </p>
      ) : (
        <form onSubmit={enviar} noValidate className="mt-8 space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <div>
            <label htmlFor="recuperar-email" className="block font-semibold">
              Email de la cuenta
            </label>
            <input
              id="recuperar-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={claseCampo}
            />
          </div>
          {error && (
            <p className="rounded-xl bg-naranja/10 p-3 text-sm font-medium text-naranja" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={enviando} className={claseBotonPrincipal}>
            {enviando ? 'Enviando…' : 'Enviarme el enlace'}
          </button>
        </form>
      )}
      <p className="mt-6 text-center">
        <Link to="/admin/entrar" className="font-semibold text-verde underline">
          ← Volver a entrar
        </Link>
      </p>
    </PaginaSimple>
  )
}
