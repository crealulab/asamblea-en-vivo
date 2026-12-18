import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { fechaLarga, horaCorta } from '../../lib/asamblea'
import { codigoLegible } from '../../lib/censo'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import { supabase } from '../../lib/supabase'

interface Tarjeta {
  id: string
  derecho_voto: boolean
  codigo_acceso: string | null
  socios: { numero_socio: string; nombre: string; apellidos: string } | null
}

interface DatosAsamblea {
  titulo: string
  fecha: string
  hora_primera: string
  lugar: string | null
}

/**
 * Tarjetas para recortar y entregar a cada socio con su código personal.
 * Se imprimen desde el navegador (Imprimir → Guardar como PDF); la hoja de estilos oculta el menú al imprimir.
 */
export default function TarjetasCodigos() {
  const { asambleaId = '' } = useParams()
  const { asociacion } = useContextoAdmin()
  const [asamblea, setAsamblea] = useState<DatosAsamblea | null>(null)
  const [tarjetas, setTarjetas] = useState<Tarjeta[] | null>(null)

  useEffect(() => {
    Promise.all([
      supabase.from('asambleas').select('titulo, fecha, hora_primera, lugar').eq('id', asambleaId).maybeSingle<DatosAsamblea>(),
      supabase
        .from('participantes')
        .select('id, derecho_voto, codigo_acceso, socios(numero_socio, nombre, apellidos)')
        .eq('asamblea_id', asambleaId)
        .returns<Tarjeta[]>(),
    ]).then(([a, p]) => {
      setAsamblea(a.data)
      setTarjetas(
        [...(p.data ?? [])].sort((x, y) =>
          (x.socios?.numero_socio ?? '').localeCompare(y.socios?.numero_socio ?? '', 'es', { numeric: true }),
        ),
      )
    })
  }, [asambleaId])

  if (!asamblea || !tarjetas) return <p role="status" className="text-tinta/70">Preparando las tarjetas…</p>

  return (
    <>
      <div className="print:hidden">
        <Link to={`/admin/asambleas/${asambleaId}/censo`} className="text-sm font-semibold text-verde hover:underline">
          ← Censo y códigos
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold">Tarjetas con los códigos</h1>
        <p className="mt-2 max-w-2xl text-tinta/80">
          {tarjetas.length} tarjetas. Imprímelas (o guárdalas en PDF desde el diálogo de impresión), recórtalas y entrega
          a cada socio la suya. El código es personal: quien lo tenga puede registrarse en su nombre.
        </p>
        <button type="button" onClick={() => window.print()} className="mt-4 rounded-xl bg-verde px-5 py-3 font-semibold text-white hover:bg-verde/90">
          Imprimir o guardar en PDF
        </button>
      </div>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 print:mt-0 print:grid-cols-2 print:gap-2">
        {tarjetas.map((t) => (
          <li key={t.id} className="break-inside-avoid rounded-2xl border-2 border-dashed border-tinta/30 bg-white p-5 print:rounded-none">
            <p className="text-xs uppercase tracking-wide text-tinta/70">{asociacion.nombre}</p>
            <p className="font-bold">{asamblea.titulo}</p>
            <p className="text-sm text-tinta/70">
              {fechaLarga(asamblea.fecha)}, {horaCorta(asamblea.hora_primera)} h{asamblea.lugar ? ` · ${asamblea.lugar}` : ''}
            </p>
            <p className="mt-3 text-lg font-semibold">
              {t.socios?.nombre} {t.socios?.apellidos}
            </p>
            <p className="text-sm text-tinta/70">
              Socio nº {t.socios?.numero_socio} · {t.derecho_voto ? 'Con derecho a voto' : 'Sin derecho a voto (puede asistir)'}
            </p>
            <p className="mt-3 text-sm">Tu código personal:</p>
            <p className="font-mono text-3xl font-extrabold tracking-widest text-verde">
              {t.codigo_acceso ? codigoLegible(t.codigo_acceso) : '—'}
            </p>
            <p className="mt-2 text-xs text-tinta/70">
              En la sala, escanea el QR con el móvil y escribe este código. No lo compartas.
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
