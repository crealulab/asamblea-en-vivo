import { useRef, useState } from 'react'

import { mensajeEnsayo, repetirConPausas, type AccionEnsayo } from '../lib/ensayo'
import { supabase } from '../lib/supabase'

interface Props {
  asambleaId: string
  /** Id del punto con la votación abierta, si la hay. */
  puntoAbiertoId: string | null
  enCurso: boolean
}

const boton = 'rounded-xl border border-ambar/60 bg-white px-4 py-2 font-semibold hover:bg-ambar/10 disabled:opacity-50'

/**
 * Modo ensayo (solo asociación de demostración): socios simulados que llegan, delegan, votan y piden la palabra,
 * uno a uno, con las mismas funciones y reglas que los móviles de verdad. La sala y la proyección lo ven en directo.
 */
export default function ModoEnsayo({ asambleaId, puntoAbiertoId, enCurso }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [llegadas, setLlegadas] = useState(8)
  const [enMarcha, setEnMarcha] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const seguir = useRef(true)

  async function lanzar(etiqueta: string, accion: AccionEnsayo, veces: number, argumento: Record<string, string>) {
    setAviso(null)
    setEnMarcha(etiqueta)
    seguir.current = true
    const r = await repetirConPausas(
      async () => {
        const { data, error } = await supabase.rpc(accion, argumento)
        const respuesta = data as { ok: boolean; error?: string } | null
        if (error || !respuesta) return { ok: false, error: '' }
        return respuesta
      },
      veces,
      { seguir: () => seguir.current },
    )
    setEnMarcha(null)
    if (r.error !== undefined && !(r.error === 'sin_candidatos' && r.hechos > 0)) setAviso(mensajeEnsayo(r.error))
    else setAviso(`${etiqueta}: ${r.hechos} ${r.hechos === 1 ? 'paso simulado' : 'pasos simulados'}.`)
  }

  return (
    <section className="mt-6 rounded-2xl border-2 border-dashed border-ambar/60 bg-ambar/5 p-6" aria-labelledby="titulo-ensayo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-ensayo" className="text-xl font-bold">
          Modo ensayo
        </h2>
        <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="font-semibold text-verde underline">
          {abierto ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      <p className="mt-1 text-sm text-tinta/70">
        Solo en la asociación de demostración. Simula socios que llegan, delegan, votan y piden la palabra, uno a uno, con las mismas
        reglas que los móviles de verdad. La sala y la proyección mostrarán «Modo ensayo · datos simulados». «Reiniciar
        demostración» (en Configuración) lo borra todo.
      </p>
      {abierto && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-semibold">
              Socios que llegan
              <input
                type="number"
                min={1}
                max={30}
                value={llegadas}
                onChange={(e) => setLlegadas(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                className="mt-1 block w-24 rounded-xl border border-tinta/20 bg-white px-3 py-2"
              />
            </label>
            <button
              type="button"
              disabled={enMarcha !== null}
              onClick={() => void lanzar('Llegadas', 'simular_llegada', llegadas, { p_asamblea: asambleaId })}
              className={boton}
            >
              Simular llegadas
            </button>
            <button
              type="button"
              disabled={enMarcha !== null || puntoAbiertoId !== null}
              onClick={() => void lanzar('Delegaciones', 'simular_delegacion', 3, { p_asamblea: asambleaId })}
              className={boton}
            >
              Simular delegaciones
            </button>
            <button
              type="button"
              disabled={enMarcha !== null || puntoAbiertoId === null}
              onClick={() => puntoAbiertoId && void lanzar('Votos', 'simular_voto', 40, { p_punto: puntoAbiertoId })}
              className={boton}
            >
              Simular votos
            </button>
            <button
              type="button"
              disabled={enMarcha !== null || !enCurso}
              onClick={() => void lanzar('Peticiones de palabra', 'simular_peticion_palabra', 3, { p_asamblea: asambleaId })}
              className={boton}
            >
              Simular peticiones de palabra
            </button>
            {enMarcha && (
              <button type="button" onClick={() => (seguir.current = false)} className="rounded-xl bg-naranja px-4 py-2 font-semibold text-white">
                Detener
              </button>
            )}
          </div>
          <p className="text-sm text-tinta/70" aria-live="polite">
            {enMarcha ? `${enMarcha} en marcha…` : (aviso ?? 'Los votos simulados solo se pueden lanzar con una votación abierta.')}
          </p>
        </div>
      )}
    </section>
  )
}
