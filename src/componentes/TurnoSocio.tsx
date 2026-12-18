import { useCallback, useEffect, useState } from 'react'

import { mensajeTurno } from '../lib/turnos'
import { supabase } from '../lib/supabase'

interface MiTurno {
  estado: 'pedido' | 'hablando' | null
  posicion: number | null
  en_cola: number
}

/**
 * Móvil del socio: «Pedir la palabra», su posición en la cola y «Retirar».
 * El socio solo puede leer su propio turno, así que la posición se consulta cada pocos segundos.
 */
export default function TurnoSocio({ token }: { token: string }) {
  const [mio, setMio] = useState<MiTurno | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const leer = useCallback(
    () =>
      supabase.rpc('mi_turno', { p_token: token }).then(({ data }) => {
        setMio((data as MiTurno | null) ?? null)
      }),
    [token],
  )

  useEffect(() => {
    void leer()
    const id = setInterval(() => void leer(), 4000)
    return () => clearInterval(id)
  }, [leer])

  async function llamar(funcion: 'pedir_palabra' | 'retirar_palabra') {
    setError(null)
    setEnviando(true)
    const { data, error: errorRpc } = await supabase.rpc(funcion, { p_token: token })
    setEnviando(false)
    const r = data as { ok: boolean; error?: string } | null
    if (errorRpc || !r) setError(mensajeTurno(''))
    else if (!r.ok) setError(mensajeTurno(r.error ?? ''))
    await leer()
  }

  if (!mio) return null

  return (
    <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-turno">
      <h2 id="titulo-turno" className="text-lg font-bold">
        Turno de palabra
      </h2>
      {mio.estado === 'hablando' ? (
        <p className="mt-2 rounded-xl bg-verde/15 p-4 text-lg font-bold text-verde" role="status">
          Tienes la palabra.
        </p>
      ) : mio.estado === 'pedido' ? (
        <>
          <p className="mt-2 text-lg" role="status" aria-live="polite">
            Has pedido la palabra. Vas <strong>{mio.posicion === 1 ? 'el primero' : `en el puesto ${mio.posicion}`}</strong> de la
            cola.
          </p>
          <button
            type="button"
            disabled={enviando}
            onClick={() => void llamar('retirar_palabra')}
            className="mt-3 w-full rounded-xl border border-tinta/20 px-5 py-3 font-semibold hover:bg-crema disabled:opacity-50"
          >
            Retirar mi petición
          </button>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-tinta/70">
            {mio.en_cola === 0 ? 'Nadie ha pedido la palabra.' : `${mio.en_cola} ${mio.en_cola === 1 ? 'persona espera' : 'personas esperan'} turno.`}
          </p>
          <button
            type="button"
            disabled={enviando}
            onClick={() => void llamar('pedir_palabra')}
            className="mt-3 w-full rounded-xl bg-tinta px-5 py-4 text-lg font-semibold text-crema hover:bg-tinta/90 disabled:opacity-50"
          >
            ✋ Pedir la palabra
          </button>
        </>
      )}
      {error && (
        <p className="mt-2 text-sm font-medium text-naranja" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
