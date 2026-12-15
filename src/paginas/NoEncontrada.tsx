import { Link } from 'react-router'

export default function NoEncontrada() {
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-extrabold">Página no encontrada</h1>
      <p className="mt-4 text-tinta/70">La dirección no existe o el enlace ha caducado.</p>
      <Link to="/" className="mt-8 inline-block rounded-xl bg-verde px-5 py-3 font-semibold text-crema hover:bg-verde/90">
        Ir a la portada
      </Link>
    </main>
  )
}
