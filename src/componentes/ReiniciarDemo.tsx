import { useState } from 'react'

import { useContextoAdmin } from '../lib/contextoAdmin'
import { aplicarMarca } from '../lib/marca'
import { supabase } from '../lib/supabase'

/**
 * Solo en la asociación ficticia de demostración: deja el censo y la asamblea de ejemplo como al principio.
 * La comprobación de verdad la hace la función reiniciar_demo() en la base de datos.
 */
export default function ReiniciarDemo() {
  const { asociacion, recargarAsociacion } = useContextoAdmin()
  const [confirmar, setConfirmar] = useState(false)
  const [trabajando, setTrabajando] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  if (!asociacion.es_demo) return null

  async function reiniciar() {
    if (!confirmar) {
      setConfirmar(true)
      setMensaje(null)
      return
    }
    setConfirmar(false)
    setTrabajando(true)
    const { data, error } = await supabase.rpc('reiniciar_demo')
    setTrabajando(false)
    const r = data as { ok: boolean; asambleas_borradas?: number } | null
    if (error || !r?.ok) {
      setMensaje({ tipo: 'error', texto: 'No se ha podido reiniciar la demostración.' })
      return
    }
    aplicarMarca('crealu')
    await recargarAsociacion()
    setMensaje({
      tipo: 'ok',
      texto: `Demostración reiniciada: ${r.asambleas_borradas ?? 0} ${r.asambleas_borradas === 1 ? 'asamblea borrada' : 'asambleas borradas'}, censo de 20 socios ficticios y asamblea de ejemplo de 2027 listos.`,
    })
  }

  return (
    <section className="mt-8 rounded-2xl border-2 border-dashed border-naranja/40 bg-white p-6" aria-labelledby="titulo-demo">
      <p className="text-sm font-semibold uppercase tracking-wide text-naranja">Solo en la demostración</p>
      <h2 id="titulo-demo" className="mt-1 text-xl font-bold">
        Reiniciar demostración
      </h2>
      <p className="mt-1 text-sm text-tinta/70">
        Borra todas las asambleas de {asociacion.nombre} (votos, delegaciones y actas incluidos) y vuelve a crear el censo de 20
        socios ficticios y la asamblea de ejemplo. También vuelve a las reglas de la ley y al tema CreaLu. No se puede deshacer.
      </p>
      {mensaje && (
        <p
          role={mensaje.tipo === 'ok' ? 'status' : 'alert'}
          className={`mt-4 rounded-xl p-4 font-semibold ${mensaje.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}
        >
          {mensaje.texto}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={trabajando}
          onClick={() => void reiniciar()}
          className={`rounded-xl px-5 py-3 font-semibold disabled:opacity-50 ${
            confirmar ? 'bg-naranja text-white' : 'border border-naranja text-naranja hover:bg-naranja/5'
          }`}
        >
          {trabajando ? 'Reiniciando…' : confirmar ? 'Se borrará todo. ¿Seguro?' : 'Reiniciar demostración'}
        </button>
        {confirmar && (
          <button type="button" onClick={() => setConfirmar(false)} className="rounded-xl border border-tinta/20 px-5 py-3 font-semibold">
            Cancelar
          </button>
        )}
      </div>
    </section>
  )
}
