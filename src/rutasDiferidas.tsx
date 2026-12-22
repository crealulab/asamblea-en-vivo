import { lazy, Suspense, type ReactNode } from 'react'

export const Entrar = lazy(() => import('./paginas/admin/Entrar'))
export const InicioAdmin = lazy(() => import('./paginas/admin/InicioAdmin'))
export const Configuracion = lazy(() => import('./paginas/admin/Configuracion'))
export const EditarAsamblea = lazy(() => import('./paginas/admin/EditarAsamblea'))
export const CensoAsamblea = lazy(() => import('./paginas/admin/CensoAsamblea'))
export const TarjetasCodigos = lazy(() => import('./paginas/admin/TarjetasCodigos'))
export const SalaAsamblea = lazy(() => import('./paginas/admin/SalaAsamblea'))
export const DelegacionesAsamblea = lazy(() => import('./paginas/admin/DelegacionesAsamblea'))
export const ActaAsamblea = lazy(() => import('./paginas/admin/ActaAsamblea'))
export const Historial = lazy(() => import('./paginas/admin/Historial'))
export const Socios = lazy(() => import('./paginas/admin/Socios'))
export const Proyectar = lazy(() => import('./paginas/Proyectar'))
export const EntradaSocio = lazy(() => import('./paginas/socio/EntradaSocio'))
export const Privacidad = lazy(() => import('./paginas/Privacidad'))
export const Condiciones = lazy(() => import('./paginas/Condiciones'))
export const Verificar = lazy(() => import('./paginas/Verificar'))
export const Alta = lazy(() => import('./paginas/cuenta/Alta'))
export const RecuperarContrasena = lazy(() => import('./paginas/cuenta/RecuperarContrasena'))
export const NuevaContrasena = lazy(() => import('./paginas/cuenta/NuevaContrasena'))
export const Bienvenida = lazy(() => import('./paginas/admin/Bienvenida'))
export const PaginaPrimerosPasos = lazy(() => import('./paginas/admin/PaginaPrimerosPasos'))

export function CargaPagina({ children }: { children: ReactNode }) {
  return <Suspense fallback={<p className="text-tinta/70" role="status">Cargando…</p>}>{children}</Suspense>
}
