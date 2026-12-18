import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'

import Logo from '../../componentes/Logo'
import { useSesion } from '../../lib/sesion'
import { supabaseConfigurado } from '../../lib/supabase'

/** Pantalla de inicio de sesión de la secretaría (email y contraseña de Supabase Auth). */
export default function Entrar() {
  const { cargando, sesion, entrar } = useSesion()
  const ubicacion = useLocation()
  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Si ya hay sesión, no tiene sentido ver el formulario. Si la cuenta no es de secretaría,
  // la ruta protegida de /admin se encarga de explicarlo.
  const destino = (ubicacion.state as { desde?: string } | null)?.desde ?? '/admin'
  if (!cargando && sesion) return <Navigate to={destino} replace />

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)
    const mensaje = await entrar(email, contrasena)
    setEnviando(false)
    if (mensaje) setError(mensaje)
  }

  return (
    <div className="min-h-dvh">
      <header className="fondo-oscuro bg-tinta px-4 py-4 sm:px-8">
        <Link to="/" aria-label="Volver a la portada">
          <Logo claro />
        </Link>
      </header>

      <main className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-extrabold">Entrar como secretaría</h1>
        <p className="mt-2 text-tinta/70">Accede para preparar y dirigir las asambleas de tu asociación.</p>

        {!supabaseConfigurado && (
          <p className="mt-6 rounded-xl bg-ambar/20 p-4 text-sm" role="alert">
            Falta configurar Supabase: copia <code>.env.example</code> como <code>.env</code> y rellena la URL y la clave
            publicable.
          </p>
        )}

        <form onSubmit={enviar} className="mt-8 space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <div>
            <label htmlFor="email" className="block font-semibold">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-tinta/20 px-4 py-3 focus:border-verde focus:outline-none focus:ring-2 focus:ring-verde/40"
            />
          </div>
          <div>
            <label htmlFor="contrasena" className="block font-semibold">
              Contraseña
            </label>
            <input
              id="contrasena"
              type="password"
              autoComplete="current-password"
              required
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              className="mt-1 w-full rounded-xl border border-tinta/20 px-4 py-3 focus:border-verde focus:outline-none focus:ring-2 focus:ring-verde/40"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-naranja/10 p-3 text-sm font-medium text-naranja" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="w-full rounded-xl bg-verde px-5 py-3 text-lg font-semibold text-white hover:bg-verde/90 disabled:opacity-60"
          >
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
          <p className="text-center text-sm">
            <Link to="/recuperar-contrasena" className="font-semibold text-verde underline">
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
        </form>

        <p className="mt-6 rounded-2xl bg-white p-4 text-center ring-1 ring-tinta/10">
          ¿Tu asociación aún no usa la app?{' '}
          <Link to="/alta" className="font-semibold text-verde underline">
            Date de alta
          </Link>
        </p>

        {import.meta.env.DEV && (
          <p className="mt-6 text-sm text-tinta/70">
            Solo en desarrollo: la cuenta de prueba es <strong>secretaria@example.com</strong> y su contraseña está en el
            README (apartado «Cuentas de prueba»).
          </p>
        )}
      </main>
    </div>
  )
}
