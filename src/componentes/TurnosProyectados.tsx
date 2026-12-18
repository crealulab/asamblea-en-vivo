import { colaDeTurnos, cronometro, nombreCorto, type Turno } from '../lib/turnos'
import { useAhora } from '../lib/tiempo'

const COLOR_FASE = { normal: 'text-crema', 'ultimo-minuto': 'text-ambar', pasado: 'text-naranja' } as const

/** Pantalla grande: quién tiene la palabra, su cronómetro y los tres siguientes. Solo nombre de pila y número. */
export default function TurnosProyectados({ turnos, minutos }: { turnos: Turno[]; minutos: number }) {
  const ahora = useAhora(1000)
  const { hablando, cola } = colaDeTurnos(turnos)
  if (!hablando && cola.length === 0) return null
  const reloj = hablando?.inicio_en ? cronometro(hablando.inicio_en, ahora.getTime(), minutos) : null

  return (
    <div className="rounded-3xl bg-crema/10 p-6">
      <p className="text-xl font-semibold uppercase tracking-wide text-crema/70">Turno de palabra</p>
      {hablando && reloj ? (
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
          <p className="text-3xl font-extrabold">{nombreCorto(hablando)}</p>
          <p className={`text-6xl font-extrabold tabular-nums ${COLOR_FASE[reloj.fase]}`}>{reloj.texto}</p>
        </div>
      ) : (
        <p className="mt-2 text-2xl text-crema/80">Enseguida se da la palabra.</p>
      )}
      {cola.length > 0 && (
        <p className="mt-4 text-xl text-crema/80">
          Siguientes: {cola.slice(0, 3).map(nombreCorto).join(' · ')}
          {cola.length > 3 ? ` y ${cola.length - 3} más` : ''}
        </p>
      )}
    </div>
  )
}
