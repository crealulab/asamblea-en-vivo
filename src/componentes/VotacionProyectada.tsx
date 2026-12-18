import { useEffect, useState } from 'react'

import { CANAL_PROYECCION, type MensajeProyeccion } from '../lib/animacion'
import { nombreMayoria, puntoAbierto, textoParticipacion, ultimoCerrado, type PuntoVotacion } from '../lib/votacion'
import ResultadoAnimado from './ResultadoAnimado'

/** Pantalla grande: la votación en curso (solo participación) o el último resultado, animado. Nunca quién ha votado qué. */
export default function VotacionProyectada({ puntos, posibles, asambleaId }: { puntos: PuntoVotacion[]; posibles: number; asambleaId: string }) {
  const abierto = puntoAbierto(puntos)
  const ultimo = ultimoCerrado(puntos)
  const [repeticion, setRepeticion] = useState(0)

  // «Repetir animación» desde la sala (otra pestaña del mismo navegador).
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const canal = new BroadcastChannel(CANAL_PROYECCION)
    canal.onmessage = (e: MessageEvent<MensajeProyeccion>) => {
      if (e.data?.tipo === 'repetir-animacion' && e.data.asambleaId === asambleaId) setRepeticion((n) => n + 1)
    }
    return () => canal.close()
  }, [asambleaId])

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
  if (!ultimo) return null
  // La key hace que la animación empiece de nuevo con cada punto cerrado y con cada «Repetir animación».
  return <ResultadoAnimado key={`${ultimo.id}-${repeticion}`} punto={ultimo} />
}
