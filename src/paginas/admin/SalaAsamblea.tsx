import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { NOMBRE_ESTADO, type EstadoAsamblea } from '../../lib/asamblea'
import { resumirAsistencia, useAsistentes, type Asistente } from '../../lib/asistencia'
import { supabase } from '../../lib/supabase'

/**
 * Sala de la asamblea (para la secretaría): abrir el registro, proyectar el QR
 * y ver en directo quién ha llegado. Desde aquí también se libera un código usado por error.
 */
export default function SalaAsamblea() {
  const { asambleaId = '' } = useParams()
  const [asamblea, setAsamblea] = useState<{ titulo: string; estado: EstadoAsamblea } | null>(null)
  const asistentes = useAsistentes(asambleaId)
  const [aviso, setAviso] = useState<string | null>(null)
  const [liberando, setLiberando] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('asambleas')
      .select('titulo, estado')
      .eq('id', asambleaId)
      .maybeSingle()
      .then(({ data }) => setAsamblea(data))
  }, [asambleaId])

  if (!asamblea || !asistentes) return <p role="status" className="text-tinta/70">Cargando la sala…</p>

  const resumen = resumirAsistencia(asistentes)
  const abierta = asamblea.estado === 'convocada' || asamblea.estado === 'en_curso'

  async function abrirRegistro() {
    setAviso(null)
    const { error } = await supabase.from('asambleas').update({ estado: 'convocada' }).eq('id', asambleaId)
    if (error) {
      setAviso('No se ha podido abrir el registro. Inténtalo otra vez.')
      return
    }
    await supabase.from('registro_eventos').insert({ asamblea_id: asambleaId, tipo: 'registro_abierto', detalle: {} })
    setAsamblea((a) => (a ? { ...a, estado: 'convocada' } : a))
  }

  async function liberar(asistente: Asistente) {
    if (liberando !== asistente.id) {
      setLiberando(asistente.id) // Primer clic: pide confirmación en la misma fila.
      return
    }
    setLiberando(null)
    const { error } = await supabase
      .from('participantes')
      .update({ auth_uid: null, presente: false, llegada_en: null })
      .eq('id', asistente.id)
    if (error) {
      setAviso('No se ha podido liberar el código.')
      return
    }
    await supabase.from('registro_eventos').insert({
      asamblea_id: asambleaId,
      tipo: 'asistencia_anulada',
      detalle: { participante_id: asistente.id },
    })
  }

  return (
    <>
      <Link to={`/admin/asambleas/${asambleaId}`} className="text-sm font-semibold text-verde hover:underline">
        ← {asamblea.titulo}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold">Sala y registro</h1>
        <span className="rounded-full bg-tinta/10 px-3 py-1 text-sm font-semibold">{NOMBRE_ESTADO[asamblea.estado]}</span>
      </div>

      {aviso && (
        <p className="mt-4 rounded-xl bg-naranja/10 p-4 font-semibold text-naranja" role="alert">
          {aviso}
        </p>
      )}

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
        {resumen.total === 0 && (
          <p>
            Esta asamblea aún no tiene censo.{' '}
            <Link to={`/admin/asambleas/${asambleaId}/censo`} className="font-semibold text-verde underline">
              Cárgalo primero
            </Link>
            .
          </p>
        )}
        {resumen.total > 0 && asamblea.estado === 'borrador' && (
          <>
            <p>
              Cuando la convocatoria esté enviada, abre el registro: los socios podrán entrar con el QR y su código. Mientras
              nadie haya llegado, puedes seguir cambiando el orden del día y el censo.
            </p>
            <button type="button" onClick={() => void abrirRegistro()} className="mt-4 rounded-xl bg-verde px-5 py-3 font-semibold text-white hover:bg-verde/90">
              Abrir el registro de asistencia
            </button>
          </>
        )}
        {abierta && (
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-lg">
              Registro <strong className="text-verde">abierto</strong>. Proyecta el QR en la sala:
            </p>
            <a href={`/proyectar/${asambleaId}`} target="_blank" rel="noreferrer" className="rounded-xl bg-tinta px-5 py-3 font-semibold text-crema hover:bg-tinta/90">
              Abrir la pantalla para proyectar ↗
            </a>
          </div>
        )}
        {asamblea.estado === 'finalizada' && <p>La asamblea ha terminado.</p>}
      </section>

      {resumen.total > 0 && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-asistentes">
          <h2 id="titulo-asistentes" className="text-xl font-bold">
            Asistencia
          </h2>
          <p className="mt-1 text-tinta/70" aria-live="polite">
            <strong className="text-tinta">{resumen.presentes}</strong> de {resumen.total} socios han llegado ·{' '}
            {resumen.presentesConVoto} de {resumen.conVoto} con derecho a voto. Se actualiza sola.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-tinta/15 text-tinta/60">
                <tr>
                  <th className="py-2 pr-3">Nº</th>
                  <th className="py-2 pr-3">Socio</th>
                  <th className="py-2 pr-3">Voto</th>
                  <th className="py-2 pr-3">Llegada</th>
                  <th className="py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tinta/10">
                {asistentes.map((a) => (
                  <tr key={a.id} className={a.presente ? '' : 'text-tinta/50'}>
                    <td className="py-2 pr-3 tabular-nums">{a.socios?.numero_socio}</td>
                    <td className="py-2 pr-3">
                      {a.socios?.nombre} {a.socios?.apellidos}
                    </td>
                    <td className="py-2 pr-3">{a.derecho_voto ? 'Sí' : 'No'}</td>
                    <td className="py-2 pr-3">
                      {a.presente && a.llegada_en
                        ? new Date(a.llegada_en).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
                        : 'No ha llegado'}
                    </td>
                    <td className="py-2 text-right">
                      {a.auth_uid && (
                        <button type="button" onClick={() => void liberar(a)} className="rounded-lg border border-naranja/40 px-3 py-1 text-xs font-semibold text-naranja hover:bg-naranja/10">
                          {liberando === a.id ? '¿Seguro? Pulsa otra vez' : 'Liberar código'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-tinta/60">
            «Liberar código» desvincula el móvil que lo usó, por ejemplo si un socio cambia de teléfono o alguien lo usó por
            error. El socio podrá volver a entrar con el mismo código.
          </p>
        </section>
      )}
    </>
  )
}
