import { useState } from 'react'

import { useContextoAdmin } from '../lib/contextoAdmin'
import { supabase } from '../lib/supabase'

/** Configuración › Delegar desde el móvil: el socio que no va autoriza la delegación con su código. */
export default function ConfigDelegacionMovil() {
  const { asociacion, recargarAsociacion } = useContextoAdmin()
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function cambiar(activa: boolean) {
    setGuardando(true)
    const { data, error } = await supabase.from('asociaciones').update({ delegacion_movil: activa }).eq('id', asociacion.id).select('id')
    setGuardando(false)
    if (error || !data || data.length === 0) {
      setMensaje({ tipo: 'error', texto: 'No se ha podido guardar. Inténtalo otra vez.' })
      return
    }
    setMensaje({ tipo: 'ok', texto: activa ? 'Activado: los socios ya pueden delegar desde su móvil.' : 'Desactivado.' })
    await recargarAsociacion()
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-delegacion-movil">
      <h2 id="titulo-delegacion-movil" className="text-xl font-bold">
        Delegar el voto desde el móvil
      </h2>
      <p className="mt-1 text-sm text-tinta/70">
        El socio que no puede ir abre el enlace de la asamblea, se identifica con el código de su tarjeta y elige quién le
        representa. Queda registrado con fecha y hora, y se respetan el límite de representados y el resto de reglas. Actívalo solo
        si vuestros estatutos no exigen la autorización firmada en papel.
      </p>
      <label className="mt-4 flex items-center gap-3 font-semibold">
        <input
          type="checkbox"
          checked={asociacion.delegacion_movil}
          disabled={guardando}
          onChange={(e) => void cambiar(e.target.checked)}
          className="h-5 w-5 accent-verde"
        />
        Permitir delegar desde el móvil
      </label>
      {asociacion.max_delegaciones === 0 && (
        <p className="mt-2 text-sm text-naranja">Ahora mismo el máximo de delegaciones por persona es 0, así que nadie puede delegar.</p>
      )}
      {mensaje && (
        <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`mt-3 font-semibold ${mensaje.tipo === 'ok' ? 'text-verde' : 'text-naranja'}`}>
          {mensaje.texto}
        </p>
      )}
    </section>
  )
}
