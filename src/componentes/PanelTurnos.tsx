import { useState } from 'react'

import { colaDeTurnos, cronometro, mensajeTurno, type Turno } from '../lib/turnos'
import { supabase } from '../lib/supabase'
import { useAhora } from '../lib/tiempo'

const COLOR_FASE = { normal: 'text-tinta', 'ultimo-minuto': 'text-ambar', pasado: 'text-naranja' } as const

function nombreCompleto(t: Turno): string {
  const s = t.participantes?.socios
  return s ? `${s.nombre} ${s.apellidos} (n.º ${s.numero_socio})` : 'Socio'
}

/** Turno de palabra en la sala: quién habla con su cronómetro y la cola en orden de petición. */
export default function PanelTurnos({ turnos, minutos }: { turnos: Turno[]; minutos: number }) {
  const ahora = useAhora(1000)
  const [aviso, setAviso] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const { hablando, cola, intervenciones } = colaDeTurnos(turnos)

  async function llamar(funcion: 'dar_palabra' | 'terminar_palabra' | 'saltar_turno', turno: Turno) {
    setAviso(null)
    setTrabajando(true)
    const { data, error } = await supabase.rpc(funcion, { p_turno: turno.id })
    setTrabajando(false)
    const r = data as { ok: boolean; error?: string } | null
    if (error || !r) setAviso(mensajeTurno(''))
    else if (!r.ok) setAviso(mensajeTurno(r.error ?? ''))
  }

  const reloj = hablando?.inicio_en ? cronometro(hablando.inicio_en, ahora.getTime(), minutos) : null

  return (
    <div>
      {aviso && (
        <p className="mb-3 rounded-xl bg-naranja/10 p-3 font-semibold text-naranja" role="alert">
          {aviso}
        </p>
      )}
      <div className="rounded-xl bg-crema/60 p-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-tinta/70">Tiene la palabra</p>
        {hablando && reloj ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <p className="text-lg font-bold">{nombreCompleto(hablando)}</p>
            <p className={`text-3xl font-extrabold tabular-nums ${COLOR_FASE[reloj.fase]}`} aria-label={`Tiempo de intervención ${reloj.texto}`}>
              {reloj.texto} <span className="text-base font-semibold text-tinta/70">/ {minutos}:00</span>
            </p>
            <button
              type="button"
              disabled={trabajando}
              onClick={() => void llamar('terminar_palabra', hablando)}
              className="rounded-xl bg-tinta px-4 py-2 font-semibold text-crema hover:bg-tinta/90 disabled:opacity-50"
            >
              Terminar intervención
            </button>
          </div>
        ) : (
          <p className="mt-1 text-tinta/70">Nadie. Da la palabra al primero de la cola.</p>
        )}
      </div>

      <h3 className="mt-4 font-bold">Cola ({cola.length})</h3>
      {cola.length === 0 ? (
        <p className="mt-1 text-sm text-tinta/70">Nadie ha pedido la palabra. Los socios la piden desde su móvil.</p>
      ) : (
        <ol className="mt-2 divide-y divide-tinta/10">
          {cola.map((t, i) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="mr-2 font-bold tabular-nums text-tinta/70">{i + 1}.</span>
                {nombreCompleto(t)}
                <span className="ml-2 text-xs text-tinta/70">
                  {new Date(t.pedido_en).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  disabled={trabajando}
                  onClick={() => void llamar('dar_palabra', t)}
                  className="rounded-lg bg-verde px-3 py-1.5 text-sm font-semibold text-white hover:bg-verde/90 disabled:opacity-50"
                >
                  Dar la palabra
                </button>
                <button
                  type="button"
                  disabled={trabajando}
                  onClick={() => void llamar('saltar_turno', t)}
                  className="rounded-lg border border-tinta/20 px-3 py-1.5 text-sm font-semibold hover:bg-crema disabled:opacity-50"
                >
                  Saltar
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-xs text-tinta/70">
        {intervenciones} {intervenciones === 1 ? 'intervención' : 'intervenciones'} hasta ahora. Cada intervención tiene {minutos}{' '}
        {minutos === 1 ? 'minuto' : 'minutos'} (se cambia en Configuración): el cronómetro se pone ámbar en el último minuto y
        naranja al pasarse.
      </p>
    </div>
  )
}
