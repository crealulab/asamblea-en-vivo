import { nombreMayoria, puntoAbierto, resultadoDe, textoParticipacion, ultimoCerrado, type PuntoVotacion } from '../lib/votacion'

/** Pantalla grande: la votación en curso (solo participación) o el último resultado. Nunca quién ha votado qué. */
export default function VotacionProyectada({ puntos, posibles }: { puntos: PuntoVotacion[]; posibles: number }) {
  const abierto = puntoAbierto(puntos)
  const ultimo = ultimoCerrado(puntos)

  if (abierto) {
    return (
      <div className="rounded-3xl bg-crema/10 p-6">
        <p className="text-xl font-semibold uppercase tracking-wide text-ambar">Votación abierta</p>
        <p className="mt-2 text-3xl font-extrabold">
          {abierto.orden}. {abierto.titulo}
        </p>
        <p className="mt-2 text-xl text-crema/70">{nombreMayoria(abierto.tipo_mayoria)}</p>
        <p className="mt-4 text-4xl font-extrabold tabular-nums" aria-live="polite">
          {textoParticipacion(abierto.votos_emitidos, posibles)}
        </p>
        <p className="mt-2 text-xl text-crema/70">Vota desde tu móvil. El resultado aparecerá al cerrar.</p>
      </div>
    )
  }
  const resultado = ultimo ? resultadoDe(ultimo) : null
  if (!ultimo || !resultado) return null
  return (
    <div className="rounded-3xl bg-crema/10 p-6">
      <p className="text-xl font-semibold uppercase tracking-wide text-crema/70">Resultado</p>
      <p className="mt-2 text-3xl font-extrabold">
        {ultimo.orden}. {ultimo.titulo}
      </p>
      <p className="mt-4 text-3xl font-bold tabular-nums">
        Sí {ultimo.votos_si} · No {ultimo.votos_no} · Abstención {ultimo.votos_abstencion}
      </p>
      <p className={`mt-3 text-3xl font-extrabold ${ultimo.aprobado ? 'text-verde' : 'text-naranja'}`}>
        {ultimo.aprobado ? 'APROBADO' : 'RECHAZADO'}
      </p>
      <p className="mt-2 text-xl text-crema/80">{resultado.explicacion}</p>
    </div>
  )
}
