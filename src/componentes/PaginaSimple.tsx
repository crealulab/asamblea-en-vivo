import type { ReactNode } from 'react'
import { Link } from 'react-router'

import Logo from './Logo'

/** Marco de las páginas sueltas (alta, contraseña, condiciones): cabecera, salto al contenido y pie. */
export default function PaginaSimple({ children, ancho = 'max-w-md' }: { children: ReactNode; ancho?: string }) {
  return (
    <div className="min-h-dvh">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="fondo-oscuro bg-tinta px-4 py-4 sm:px-8">
        <Link to="/" aria-label="Ir a la portada">
          <Logo claro />
        </Link>
      </header>
      <main id="contenido" tabIndex={-1} className={`mx-auto ${ancho} px-4 py-10`}>
        {children}
      </main>
      <footer className={`mx-auto ${ancho} px-4 pb-8 text-sm text-tinta/70`}>
        <Link to="/condiciones" className="underline hover:text-tinta">
          Condiciones de uso
        </Link>{' '}
        ·{' '}
        <Link to="/privacidad" className="underline hover:text-tinta">
          Privacidad
        </Link>
      </footer>
    </div>
  )
}

export const claseCampo =
  'mt-1 w-full rounded-xl border border-tinta/20 bg-white px-4 py-3 focus:border-verde focus:outline-none focus:ring-2 focus:ring-verde/40'
export const claseBotonPrincipal =
  'w-full rounded-xl bg-verde px-5 py-3 text-lg font-semibold text-white hover:bg-verde/90 disabled:opacity-60'
