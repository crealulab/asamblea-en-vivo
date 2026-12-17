import { useState } from 'react'

import { supabase } from '../lib/supabase'
import {
  mensajeVotacion,
  nombreMayoria,
  puntoAbierto,
  resultadoDe,
  textoParticipacion,
  usePuntosVotacion,
  type PuntoVotacion,
} from '../lib/votacion'

/**
 * Votaciones en la sala (secretaría): abrir y cerrar la votación de cada punto.
 * Mientras está abierta solo se ve cuántos han votado; el resultado aparece al cerrar.
 */
export default function PanelVotaciones({ asambleaId, posibles }: { asambleaId: string; posibles: number }) {
  const puntos = usePuntosVotacion(asambleaId)
  const [aviso, setAviso] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [cerrando, setCerrando] = useState<string | null>(null)

  if (!puntos) return <p role="status" className="text-tinta/70">Cargando el orden del día…</p>
  const abierto = puntoAbierto(puntos)

  async function llamar(funcion: 'abrir_votacion' | 'cerrar_votacion', punto: PuntoVotacion) {
    if (funcion === 'cerrar_votacion' && cerrando !== punto.id) {
      setCerrando(punto.id) // Primer clic: pide confirmación.
      return
    }
    setCerrando(null)
    setAviso(null)
    setTrabajando(true)
    const { data, error } = await supabase.rpc(funcion, { p_punto: punto.id })
    setTrabajando(false)
    const respuesta = data as { ok: boolean; error?: string } | null
    if (error || !respuesta) setAviso(mensajeVotacion(''))
    else if (!respuesta.ok) setAviso(mensajeVotacion(respuesta.error ?? ''))
  }

  return (
    <div>
      {aviso && (
        <p className="mb-4 rounded-xl bg-naranja/10 p-4 font-semibold text-naranja" role="alert">
          {aviso}
        </p>
      )}
      {puntos.length === 0 && <p className="text-tinta/60">El orden del día está vacío.</p>}
      <ol className="divide-y divide-tinta/10">
        {puntos.map((p) => {
          const resultado = resultadoDe(p)
          return (
            <li key={p.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {p.orden}. {p.titulo}
                  </p>
                  <p className="text-sm text-tinta/60">
                    {p.requiere_votacion
                      ? `${nombreMayoria(p.tipo_mayoria)} · ${p.votacion_secreta ? 'voto secreto' : 'voto nominal'}`
                      : 'Sin votación'}
                  </p>
                </div>
                {p.requiere_votacion && p.estado === 'pendiente' && (
                  <button
                    type="button"
                    disabled={Boolean(abierto) || trabajando}
                    onClick={() => void llamar('abrir_votacion', p)}
                    className="rounded-xl bg-verde px-4 py-2 font-semibold text-white hover:bg-verde/90 disabled:opacity-50"
                  >
                    Abrir votación
                  </button>
                )}
                {p.estado === 'votando' && (
                  <button
                    type="button"
                    disabled={trabajando}
                    onClick={() => void llamar('cerrar_votacion', p)}
                    className="rounded-xl bg-naranja px-4 py-2 font-semibold text-white hover:bg-naranja/90 disabled:opacity-50"
                  >
                    {cerrando === p.id ? '¿Cerrar ya? Pulsa otra vez' : 'Cerrar votación'}
                  </button>
                )}
              </div>
              {p.estado === 'votando' && (
                <p className="mt-2 rounded-xl bg-ambar/15 p-3 font-semibold" aria-live="polite">
                  Votación abierta · {textoParticipacion(p.votos_emitidos, posibles)}. El resultado se verá al cerrar.
                </p>
              )}
              {p.estado === 'cerrado' && resultado && (
                <div className={`mt-2 rounded-xl p-3 ${p.aprobado ? 'bg-verde/10' : 'bg-naranja/10'}`}>
                  <p className="font-semibold tabular-nums">
                    Sí {p.votos_si} · No {p.votos_no} · Abstención {p.votos_abstencion} · Sin votar {resultado.sinVotar}
                  </p>
                  <p className={`mt-1 font-bold ${p.aprobado ? 'text-verde' : 'text-naranja'}`}>{resultado.explicacion}</p>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {abierto && (
        <p className="mt-2 text-sm text-tinta/70">
          Con una votación abierta no se pueden registrar ni anular delegaciones. Los socios que lleguen ahora también pueden votar.
        </p>
      )}
    </div>
  )
}
