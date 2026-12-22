import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'

import { filaAReglas } from '../../lib/asociacion'
import { useAsistentes, useDelegaciones } from '../../lib/asistencia'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import {
  mensajeDelegacion,
  motivoEnSala,
  nombreAsistente,
  puedenDelegar,
  puedenRepresentar,
  representadosPor,
} from '../../lib/delegacion'
import { useAsambleaEnSala } from '../../lib/salaAsamblea'
import { supabase } from '../../lib/supabase'

const claseCampo = 'mt-1 w-full rounded-xl border border-tinta/20 bg-white px-3 py-2'

/**
 * Delegaciones de voto: la secretaría las registra al recibir la autorización por escrito.
 * El límite por representante se comprueba aquí (para avisar) y en la base de datos (para impedirlo).
 */
export default function DelegacionesAsamblea() {
  const { asambleaId = '' } = useParams()
  const { asociacion } = useContextoAdmin()
  const { asamblea } = useAsambleaEnSala(asambleaId)
  const asistentes = useAsistentes(asambleaId)
  const delegaciones = useDelegaciones(asambleaId)

  const [representado, setRepresentado] = useState('')
  const [representante, setRepresentante] = useState('')
  const [autorizacion, setAutorizacion] = useState(false)
  const [nota, setNota] = useState('')
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [anulando, setAnulando] = useState<string | null>(null)

  if (asamblea === null) return <p>No se encuentra la asamblea.</p>
  if (!asamblea || !asistentes || !delegaciones) return <p role="status" className="text-tinta/70">Cargando…</p>

  const reglas = filaAReglas(asociacion)
  const porId = new Map(asistentes.map((a) => [a.id, a]))
  const cuenta = representadosPor(delegaciones)
  const abierta = asamblea.estado === 'convocada' || asamblea.estado === 'en_curso'
  const elegidos = representado !== '' && representante !== ''
  const motivo = elegidos ? motivoEnSala(representado, representante, asistentes, delegaciones, reglas) : null

  async function registrar(evento: FormEvent) {
    evento.preventDefault()
    setMensaje(null)
    if (!elegidos || motivo) return
    if (!autorizacion) {
      setMensaje({ tipo: 'error', texto: mensajeDelegacion('falta_autorizacion') })
      return
    }
    setGuardando(true)
    const { data, error } = await supabase.rpc('registrar_delegacion', {
      p_representado: representado,
      p_representante: representante,
      p_autorizacion_escrita: autorizacion,
      p_nota: nota,
    })
    setGuardando(false)
    const respuesta = data as { ok: boolean; error?: string; max?: number } | null
    if (error || !respuesta) {
      setMensaje({ tipo: 'error', texto: mensajeDelegacion(error?.message.includes('votacion_abierta') ? 'votacion_abierta' : '') })
    } else if (!respuesta.ok) {
      setMensaje({ tipo: 'error', texto: mensajeDelegacion(respuesta.error ?? '', respuesta.max) })
    } else {
      setMensaje({
        tipo: 'ok',
        texto: `Registrada: ${nombreAsistente(porId.get(representante))} representa a ${nombreAsistente(porId.get(representado))}.`,
      })
      setRepresentado('')
      setAutorizacion(false)
      setNota('')
    }
  }

  async function anular(id: string) {
    if (anulando !== id) {
      setAnulando(id) // Primer clic: pide confirmación en la misma fila.
      return
    }
    setAnulando(null)
    const { data, error } = await supabase.rpc('anular_delegacion', { p_delegacion: id, p_motivo: 'Anulada por la secretaría' })
    const respuesta = data as { ok: boolean; error?: string } | null
    if (error || !respuesta?.ok)
      setMensaje({ tipo: 'error', texto: mensajeDelegacion(error?.message.includes('votacion_abierta') ? 'votacion_abierta' : (respuesta?.error ?? '')) })
  }

  return (
    <>
      <Link to={`/admin/asambleas/${asambleaId}/sala`} className="text-sm font-semibold text-verde hover:underline">
        ← Sala de {asamblea.titulo}
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold">Delegaciones de voto</h1>
      <p className="mt-2 max-w-3xl text-tinta/80">
        Registra cada delegación cuando recibas la autorización por escrito y firmada del socio que delega. Cada persona
        presente puede representar como máximo a <strong>{reglas.maxDelegaciones}</strong>{' '}
        {reglas.maxDelegaciones === 1 ? 'socio' : 'socios'} (lo puedes cambiar en Configuración, según vuestros estatutos). Si
        el socio que delegó llega a la sala, su delegación se anula sola y vota él.
      </p>
      {asociacion.delegacion_movil && (
        <p className="mt-2 max-w-3xl text-sm text-tinta/70">
          Los socios también pueden delegar desde su móvil con el código de su tarjeta: esas delegaciones aparecen abajo marcadas
          «desde el móvil» y cuentan cuando el representante llega a la sala.
        </p>
      )}

      {mensaje && (
        <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`mt-6 rounded-xl p-4 font-semibold ${mensaje.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}>
          {mensaje.texto}
        </p>
      )}

      {!abierta && (
        <p className="mt-6 rounded-xl bg-ambar/15 p-4" role="note">
          Abre el registro de asistencia en la sala para poder registrar delegaciones.
        </p>
      )}

      {abierta && (
        <form onSubmit={registrar} className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <h2 className="text-xl font-bold">Nueva delegación</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="font-semibold">Socio que delega (ausente)</span>
              <select value={representado} onChange={(e) => setRepresentado(e.target.value)} className={claseCampo}>
                <option value="">Elige…</option>
                {puedenDelegar(asistentes, delegaciones).map((a) => (
                  <option key={a.id} value={a.id}>
                    {nombreAsistente(a)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-semibold">Le representa (presente)</span>
              <select value={representante} onChange={(e) => setRepresentante(e.target.value)} className={claseCampo}>
                <option value="">Elige…</option>
                {puedenRepresentar(asistentes, delegaciones).map((a) => (
                  <option key={a.id} value={a.id}>
                    {nombreAsistente(a)} ({cuenta.get(a.id) ?? 0}/{reglas.maxDelegaciones})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-4 flex items-start gap-3">
            <input type="checkbox" checked={autorizacion} onChange={(e) => setAutorizacion(e.target.checked)} className="mt-1 h-5 w-5 accent-verde" />
            <span>He recibido la autorización por escrito, firmada por el socio que delega.</span>
          </label>
          <label className="mt-4 block">
            <span className="font-semibold">Nota (opcional)</span>
            <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Por ejemplo: escrito entregado en la entrada" className={claseCampo} />
          </label>
          {motivo && (
            <p className="mt-4 font-semibold text-naranja" role="alert">
              {motivo}
            </p>
          )}
          <button type="submit" disabled={!elegidos || Boolean(motivo) || guardando} className="mt-5 rounded-xl bg-verde px-5 py-3 font-semibold text-white hover:bg-verde/90 disabled:opacity-50">
            {guardando ? 'Guardando…' : 'Registrar delegación'}
          </button>
        </form>
      )}

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-lista">
        <h2 id="titulo-lista" className="text-xl font-bold">
          Delegaciones registradas ({delegaciones.length})
        </h2>
        {delegaciones.length === 0 && <p className="mt-2 text-tinta/70">Todavía no hay ninguna.</p>}
        {delegaciones.length > 0 && (
          <ul className="mt-3 divide-y divide-tinta/10">
            {delegaciones.map((d) => {
              const rte = porId.get(d.representante_id)
              const cuentaQuorum = Boolean(rte?.presente)
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    <strong>{nombreAsistente(rte)}</strong> representa a {nombreAsistente(porId.get(d.representado_id))}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${d.origen === 'movil' ? 'bg-verde/15 text-verde' : 'bg-tinta/10 text-tinta/80'}`}>
                      {d.origen === 'movil' ? 'desde el móvil' : 'en papel'}
                    </span>
                    {!cuentaQuorum && <span className="ml-2 text-sm text-naranja">(aún no cuenta: el representante no está en la sala)</span>}
                  </span>
                  {abierta && (
                    <button type="button" onClick={() => void anular(d.id)} className="rounded-lg border border-naranja/40 px-3 py-1 text-xs font-semibold text-naranja hover:bg-naranja/10">
                      {anulando === d.id ? '¿Seguro? Pulsa otra vez' : 'Anular'}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
