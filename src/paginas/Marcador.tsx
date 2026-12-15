import { Link } from 'react-router'

import Logo from '../componentes/Logo'

/** Pantalla provisional para las zonas que se construirán en próximos hitos. */
export default function Marcador({ zona, descripcion }: { zona: string; descripcion: string }) {
  return (
    <div className="min-h-dvh">
      <header className="bg-tinta px-4 py-4 sm:px-8">
        <Link to="/" aria-label="Volver a la portada">
          <Logo claro />
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-naranja">En construcción</p>
        <h1 className="mt-2 text-3xl font-extrabold">{zona}</h1>
        <p className="mt-4 text-lg text-tinta/80">{descripcion}</p>
      </main>
    </div>
  )
}
