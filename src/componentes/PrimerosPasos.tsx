import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { claveReglasRevisadas, pasosPrimerosPasos, quedanPasos, type PasoInicial } from '../lib/alta'
import { useContextoAdmin } from '../lib/contextoAdmin'
import { supabase } from '../lib/supabase'

/**
 * Asistente con los cuatro primeros pasos de una asociación nueva. Cada paso se marca solo
 * según los datos. Con `compacto`, en el inicio, desaparece cuando ya está todo hecho.
 */
export default function PrimerosPasos({ compacto = false }: { compacto?: boolean }) {
  const { asociacion } = useContextoAdmin()
  const [pasos, setPasos] = useState<PasoInicial[] | null>(null)

  useEffect(() => {
    let activo = true
    Promise.all([
      supabase.from('socios').select('id', { count: 'exact', head: true }).eq('asociacion_id', asociacion.id),
      supabase
        .from('asambleas')
        .select('id')
        .eq('asociacion_id', asociacion.id)
        .order('creada_en', { ascending: true })
        .limit(1),
    ]).then(([socios, asambleas]) => {
      if (!activo) return
      setPasos(
        pasosPrimerosPasos({
          asociacionId: asociacion.id,
          tema: asociacion.tema,
          logoUrl: asociacion.logo_url,
          reglasRevisadas: localStorage.getItem(claveReglasRevisadas(asociacion.id)) === 'si',
          primeraAsambleaId: asambleas.data?.[0]?.id ?? null,
          socios: socios.count ?? 0,
        }),
      )
    })
    return () => {
      activo = false
    }
  }, [asociacion])

  if (!pasos) return compacto ? null : <p role="status" className="text-tinta/70">Cargando…</p>
  const quedan = quedanPasos(pasos)
  if (compacto && quedan === 0) return null

  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-primeros-pasos">
      <p className="text-sm font-semibold uppercase tracking-wide text-verde">Primeros pasos</p>
      <h2 id="titulo-primeros-pasos" className="mt-1 text-xl font-bold">
        {quedan === 0 ? '¡Todo listo para tu primera asamblea!' : `Te ${quedan === 1 ? 'queda 1 paso' : `quedan ${quedan} pasos`} para empezar`}
      </h2>
      <ol className="mt-4 space-y-3">
        {pasos.map((paso, i) => (
          <li key={paso.clave} className="flex items-start gap-3 rounded-xl border border-tinta/10 p-4">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                paso.hecho ? 'bg-verde text-white' : 'bg-tinta/10 text-tinta'
              }`}
              aria-hidden="true"
            >
              {paso.hecho ? '✓' : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {paso.titulo} <span className="sr-only">{paso.hecho ? '(hecho)' : '(pendiente)'}</span>
              </p>
              <p className="text-sm text-tinta/70">{paso.texto}</p>
            </div>
            <Link
              to={paso.enlace}
              className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold ${
                paso.hecho ? 'text-verde underline' : 'bg-verde text-white hover:bg-verde/90'
              }`}
            >
              {paso.hecho ? 'Revisar' : 'Empezar'}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
