import { Link } from 'react-router'

import Logo from '../componentes/Logo'

const zonas = [
  {
    titulo: 'Secretaría',
    texto: 'Convoca la asamblea, carga el censo y dirige las votaciones.',
    ruta: '/admin',
    color: 'bg-verde',
  },
  {
    titulo: 'Panel para proyectar',
    texto: 'Quórum y resultados en directo en la pantalla grande.',
    ruta: '/proyectar/demo',
    color: 'bg-naranja',
  },
  {
    titulo: 'Soy socio',
    texto: 'Escanea el QR de la sala, regístrate y vota desde el móvil.',
    ruta: '/a/demo',
    color: 'bg-ambar',
  },
]

export default function Portada() {
  return (
    <div className="min-h-dvh">
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <header className="fondo-oscuro bg-tinta px-4 py-4 sm:px-8">
        <Logo claro />
      </header>

      <main id="contenido" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-16">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">
          Asambleas sin cuentas a mano ni actas eternas.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-tinta/80">
          Registro de asistentes por QR, quórum en tiempo real, votación desde el móvil y borrador del acta al terminar.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {zonas.map((zona) => (
            <Link
              key={zona.ruta}
              to={zona.ruta}
              className="group rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-3 focus-visible:outline-verde"
            >
              <span className={`mb-4 block h-2 w-12 rounded-full ${zona.color}`} aria-hidden="true" />
              <h2 className="text-xl font-bold">{zona.titulo}</h2>
              <p className="mt-2 text-tinta/70">{zona.texto}</p>
            </Link>
          ))}
        </div>
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-8 text-sm text-tinta/70 sm:px-8">
        Proyecto de hackathon. Todos los datos de la demo son ficticios. ·{' '}
        <Link to="/privacidad" className="font-semibold underline hover:text-tinta">
          Privacidad
        </Link>
      </footer>
    </div>
  )
}
