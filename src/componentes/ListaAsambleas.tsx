import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { fechaLarga, horaCorta, NOMBRE_ESTADO, type EstadoAsamblea } from '../lib/asamblea'
import { supabase } from '../lib/supabase'

interface Resumen {
  id: string
  titulo: string
  fecha: string
  hora_primera: string
  estado: EstadoAsamblea
}

const COLOR_ESTADO: Record<EstadoAsamblea, string> = {
  borrador: 'bg-tinta/10 text-tinta',
  convocada: 'bg-ambar/20 text-tinta',
  en_curso: 'bg-naranja text-white',
  finalizada: 'bg-verde/15 text-verde',
}

/** «Mis asambleas»: las que aún no han terminado. Las finalizadas están en el Historial. */
export default function ListaAsambleas({ asociacionId }: { asociacionId: string }) {
  const [asambleas, setAsambleas] = useState<Resumen[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    supabase
      .from('asambleas')
      .select('id, titulo, fecha, hora_primera, estado')
      .eq('asociacion_id', asociacionId)
      .neq('estado', 'finalizada')
      .order('fecha', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(true)
        else setAsambleas(data)
      })
  }, [asociacionId])

  return (
    <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-asambleas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-asambleas" className="text-xl font-bold">
          Mis asambleas
        </h2>
        <Link
          to="/admin/asambleas/nueva"
          className="rounded-xl bg-verde px-4 py-2 font-semibold text-white hover:bg-verde/90"
        >
          + Nueva asamblea
        </Link>
      </div>

      {error && (
        <p className="mt-4 text-naranja" role="alert">
          No se han podido cargar las asambleas. Recarga la página.
        </p>
      )}
      {!error && asambleas === null && <p className="mt-4 text-tinta/70" role="status">Cargando…</p>}
      {asambleas?.length === 0 && (
        <p className="mt-4 text-tinta/70">No hay asambleas pendientes. Crea una con «Nueva asamblea».</p>
      )}
      {asambleas && asambleas.length > 0 && (
        <ul className="mt-4 divide-y divide-tinta/10">
          {asambleas.map((a) => (
            <li key={a.id}>
              <Link
                to={`/admin/asambleas/${a.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 hover:bg-crema"
              >
                <span>
                  <span className="block font-semibold">{a.titulo}</span>
                  <span className="text-sm text-tinta/70">
                    {fechaLarga(a.fecha)}, {horaCorta(a.hora_primera)} h
                  </span>
                </span>
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${COLOR_ESTADO[a.estado]}`}>
                  {NOMBRE_ESTADO[a.estado]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm">
        <Link to="/admin/historial" className="font-semibold text-verde underline-offset-4 hover:underline">
          Ver las asambleas ya celebradas en el Historial →
        </Link>
      </p>
    </section>
  )
}
