import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { fechaLarga } from '../../lib/asamblea'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import {
  aniosDisponibles,
  filtrarHistorial,
  leerHistorial,
  NOMBRE_ESTADO_ACTA,
  textoAcuerdos,
  type EstadoActa,
  type ResumenHistorial,
} from '../../lib/historial'

const COLOR_ACTA: Record<EstadoActa, string> = {
  sin_acta: 'bg-naranja/10 text-naranja',
  borrador: 'bg-ambar/20 text-tinta',
  rectificacion_en_borrador: 'bg-ambar/20 text-tinta',
  definitiva: 'bg-verde/15 text-verde',
  rectificada: 'bg-verde/15 text-verde',
}

/** Historial: asambleas finalizadas de la asociación con su resultado y acceso al acta (libro de actas). */
export default function Historial() {
  const { asociacion } = useContextoAdmin()
  const [lista, setLista] = useState<ResumenHistorial[] | null | undefined>(undefined)
  const [anio, setAnio] = useState<number | null>(null)
  const [texto, setTexto] = useState('')

  useEffect(() => {
    leerHistorial(asociacion.id).then(setLista)
  }, [asociacion.id])

  if (lista === undefined) return <p role="status" className="text-tinta/70">Cargando el historial…</p>
  if (lista === null)
    return (
      <p role="alert" className="rounded-xl bg-naranja/10 p-4 font-semibold text-naranja">
        No se ha podido cargar el historial. Recarga la página.
      </p>
    )

  const visibles = filtrarHistorial(lista, { anio, texto })
  const pendientesDeActa = lista.filter((a) => a.estadoActa === 'sin_acta' || a.estadoActa === 'borrador').length

  return (
    <>
      <h1 className="text-3xl font-extrabold">Historial de asambleas</h1>
      <p className="mt-2 max-w-3xl text-tinta/80">
        Las asambleas ya celebradas, con sus acuerdos y su acta. Las actas definitivas forman el libro de actas de la
        asociación y no se pueden modificar.
      </p>
      {pendientesDeActa > 0 && (
        <p className="mt-4 rounded-xl bg-ambar/15 p-4" role="note">
          {pendientesDeActa === 1 ? 'Hay 1 asamblea' : `Hay ${pendientesDeActa} asambleas`} con el acta sin terminar.
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <label className="block">
          <span className="text-sm font-semibold">Año</span>
          <select
            value={anio ?? ''}
            onChange={(e) => setAnio(e.target.value === '' ? null : Number(e.target.value))}
            className="mt-1 block rounded-xl border border-tinta/20 bg-white px-3 py-2"
          >
            <option value="">Todos</option>
            {aniosDisponibles(lista).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="block grow sm:max-w-sm">
          <span className="text-sm font-semibold">Buscar por título</span>
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Por ejemplo: extraordinaria"
            className="mt-1 block w-full rounded-xl border border-tinta/20 bg-white px-3 py-2"
          />
        </label>
      </div>

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-lista">
        <h2 id="titulo-lista" className="sr-only">
          Asambleas finalizadas
        </h2>
        <p className="text-sm text-tinta/60" aria-live="polite">
          {visibles.length} de {lista.length} {lista.length === 1 ? 'asamblea' : 'asambleas'}
        </p>
        {lista.length === 0 && <p className="mt-3 text-tinta/60">Todavía no hay ninguna asamblea finalizada.</p>}
        {lista.length > 0 && visibles.length === 0 && <p className="mt-3 text-tinta/60">Ninguna asamblea coincide con la búsqueda.</p>}
        <ul className="mt-2 divide-y divide-tinta/10">
          {visibles.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="font-semibold">{a.titulo}</p>
                <p className="text-sm text-tinta/60">
                  {fechaLarga(a.fecha)} · {a.tipo === 'extraordinaria' ? 'extraordinaria' : 'ordinaria'} · {a.convocatoria} convocatoria
                </p>
                <p className="mt-1 text-sm">
                  {textoAcuerdos(a)}
                  {a.asistencia &&
                    ` · ${a.asistencia.presentes} ${a.asistencia.presentes === 1 ? 'presente' : 'presentes'} y ${a.asistencia.representados} ${a.asistencia.representados === 1 ? 'representado' : 'representados'} de ${a.asistencia.censo}`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${COLOR_ACTA[a.estadoActa]}`}>{NOMBRE_ESTADO_ACTA[a.estadoActa]}</span>
                <Link to={`/admin/asambleas/${a.id}/acta`} className="rounded-xl border border-verde px-4 py-2 font-semibold text-verde hover:bg-verde/5">
                  {a.estadoActa === 'sin_acta' ? 'Redactar acta' : 'Ver acta'} →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
