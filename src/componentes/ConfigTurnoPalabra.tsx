import { useState, type FormEvent } from 'react'

import { useContextoAdmin } from '../lib/contextoAdmin'
import { supabase } from '../lib/supabase'

/** Configuración › Turno de palabra: minutos por intervención (1 a 30; por defecto 3). */
export default function ConfigTurnoPalabra() {
  const { asociacion, recargarAsociacion } = useContextoAdmin()
  const [minutos, setMinutos] = useState(String(asociacion.minutos_intervencion))
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const valor = Number(minutos)
    if (!Number.isInteger(valor) || valor < 1 || valor > 30) {
      setMensaje({ tipo: 'error', texto: 'Escribe un número entero de minutos entre 1 y 30.' })
      return
    }
    setGuardando(true)
    const { data, error } = await supabase.from('asociaciones').update({ minutos_intervencion: valor }).eq('id', asociacion.id).select('id')
    setGuardando(false)
    if (error || !data || data.length === 0) {
      setMensaje({ tipo: 'error', texto: 'No se ha podido guardar. Inténtalo otra vez.' })
      return
    }
    setMensaje({ tipo: 'ok', texto: 'Guardado.' })
    await recargarAsociacion()
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-turno-palabra">
      <h2 id="titulo-turno-palabra" className="text-xl font-bold">
        Turno de palabra
      </h2>
      <p className="mt-1 text-sm text-tinta/70">
        Los socios piden la palabra desde el móvil. En la sala y en la pantalla, el cronómetro se pone ámbar en el último minuto y
        naranja al pasarse del tiempo.
      </p>
      <form onSubmit={guardar} noValidate className="mt-4 flex flex-wrap items-end gap-3">
        <label className="font-semibold">
          Minutos por intervención
          <input
            type="number"
            min={1}
            max={30}
            value={minutos}
            onChange={(e) => setMinutos(e.target.value)}
            className="mt-1 block w-28 rounded-xl border border-tinta/20 bg-white px-4 py-3"
          />
        </label>
        <button type="submit" disabled={guardando} className="rounded-xl bg-verde px-5 py-3 font-semibold text-white hover:bg-verde/90 disabled:opacity-60">
          Guardar
        </button>
        {mensaje && (
          <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`font-semibold ${mensaje.tipo === 'ok' ? 'text-verde' : 'text-naranja'}`}>
            {mensaje.texto}
          </p>
        )}
      </form>
    </section>
  )
}
