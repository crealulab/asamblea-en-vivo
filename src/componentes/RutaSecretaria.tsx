import { Navigate, Outlet, useLocation } from 'react-router'

import { useSesion } from '../lib/sesion'

/**
 * Protege las pantallas de /admin:
 * - sin sesión → a la pantalla de entrada (recordando adónde quería ir);
 * - con sesión pero sin perfil de secretaría → aviso y botón para salir.
 * Ojo: esto solo es comodidad. La seguridad real la ponen las reglas RLS de la base de datos.
 */
export default function RutaSecretaria() {
  const { cargando, sesion, perfil, salir } = useSesion()
  const ubicacion = useLocation()

  if (cargando) {
    return <p className="p-8 text-tinta/70" role="status">Comprobando la sesión…</p>
  }
  if (!sesion) {
    return <Navigate to="/admin/entrar" replace state={{ desde: ubicacion.pathname }} />
  }
  // Cuenta de secretaría recién registrada (no anónima) y sin asociación: a crearla.
  if (!perfil && !sesion.user.is_anonymous && ubicacion.pathname !== '/admin/bienvenida') {
    return <Navigate to="/admin/bienvenida" replace />
  }
  if (!perfil && sesion.user.is_anonymous) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-2xl font-extrabold">Esta cuenta no es de secretaría</h1>
        <p className="mt-3 text-tinta/80">
          En este navegador hay abierta la sesión de un socio (la del móvil). Para entrar como secretaría, ciérrala primero.
        </p>
        <button
          type="button"
          onClick={() => void salir()}
          className="mt-6 rounded-xl bg-tinta px-5 py-3 font-semibold text-crema hover:bg-tinta/90"
        >
          Cerrar sesión
        </button>
      </main>
    )
  }
  return <Outlet />
}
