import { useState } from 'react'
import { Link, useParams } from 'react-router'

import DistintivoEnsayo from '../../componentes/DistintivoEnsayo'
import ModoEnsayo from '../../componentes/ModoEnsayo'
import PanelQuorum from '../../componentes/PanelQuorum'
import PanelTurnos from '../../componentes/PanelTurnos'
import PanelVotaciones from '../../componentes/PanelVotaciones'
import { CANAL_PROYECCION, type MensajeProyeccion } from '../../lib/animacion'
import { NOMBRE_ESTADO, registroAbierto } from '../../lib/asamblea'
import { filaAReglas } from '../../lib/asociacion'
import { resumirAsistencia, useAsistentes, useDelegaciones, type Asistente } from '../../lib/asistencia'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import { hayEnsayo } from '../../lib/ensayo'
import { fechaHora, horaSegundaEfectiva, quorumDeLaSala } from '../../lib/quorumSala'
import { mensajeConstitucion, useAsambleaEnSala } from '../../lib/salaAsamblea'
import { supabase } from '../../lib/supabase'
import { horaDe, useAhora } from '../../lib/tiempo'
import { useTurnos } from '../../lib/turnos'
import { puntoAbierto, ultimoCerrado, usePuntosVotacion } from '../../lib/votacion'

/**
 * Sala de la asamblea (para la secretaría): abrir el registro, proyectar el QR
 * y ver en directo quién ha llegado. Desde aquí también se libera un código usado por error.
 */
export default function SalaAsamblea() {
  const { asambleaId = '' } = useParams()
  const { asociacion } = useContextoAdmin()
  const { asamblea, recargar } = useAsambleaEnSala(asambleaId)
  const asistentes = useAsistentes(asambleaId)
  const delegaciones = useDelegaciones(asambleaId)
  const puntos = usePuntosVotacion(asambleaId)
  const turnos = useTurnos(asambleaId)
  const ahora = useAhora()
  const [aviso, setAviso] = useState<string | null>(null)
  const [liberando, setLiberando] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [finalizando, setFinalizando] = useState(false)

  if (asamblea === null) return <p>No se encuentra la asamblea.</p>
  if (!asamblea || !asistentes || !delegaciones) return <p role="status" className="text-tinta/70">Cargando la sala…</p>

  const reglas = filaAReglas(asociacion)
  const resumen = resumirAsistencia(asistentes)
  const quorum = quorumDeLaSala(asistentes, delegaciones, asamblea.convocatoria_actual, reglas)
  const abierta = registroAbierto(asamblea)
  const horaPrimera = fechaHora(asamblea.fecha, asamblea.hora_primera)
  const horaSegunda = horaSegundaEfectiva(asamblea.fecha, asamblea.hora_primera, asamblea.hora_segunda, reglas)
  const horaActual = asamblea.convocatoria_actual === 'primera' ? horaPrimera : horaSegunda
  const esHora = ahora >= horaActual
  const puedeSegunda = abierta && asamblea.estado === 'convocada' && asamblea.convocatoria_actual === 'primera' && ahora >= horaSegunda

  /** Pide a la pantalla proyectada (otra pestaña de este navegador) que repita la animación del último resultado. */
  function repetirAnimacion() {
    const canal = new BroadcastChannel(CANAL_PROYECCION)
    canal.postMessage({ tipo: 'repetir-animacion', asambleaId } satisfies MensajeProyeccion)
    canal.close()
  }

  async function abrirRegistro() {
    setAviso(null)
    const { error } = await supabase
      .from('asambleas')
      .update({ estado: 'convocada', registro_abierto_en: new Date().toISOString() })
      .eq('id', asambleaId)
    if (error) {
      setAviso('No se ha podido abrir el registro. Inténtalo otra vez.')
      return
    }
    await supabase.from('registro_eventos').insert({ asamblea_id: asambleaId, tipo: 'registro_abierto', detalle: {} })
    await recargar()
  }

  /** Llama a una función de la base de datos que comprueba hora y quórum en el servidor. */
  async function paso(funcion: 'iniciar_asamblea' | 'pasar_a_segunda') {
    setAviso(null)
    setTrabajando(true)
    const { data, error } = await supabase.rpc(funcion, { p_asamblea: asambleaId })
    setTrabajando(false)
    const respuesta = data as { ok: boolean; error?: string; hora?: string } | null
    if (error || !respuesta) setAviso(mensajeConstitucion(''))
    else if (!respuesta.ok) setAviso(mensajeConstitucion(respuesta.error ?? '', respuesta.hora))
    await recargar()
  }

  /** Finaliza la asamblea (dos clics). La base de datos no deja hacerlo con una votación abierta. */
  async function finalizar() {
    if (!finalizando) {
      setFinalizando(true)
      return
    }
    setFinalizando(false)
    setAviso(null)
    setTrabajando(true)
    const { data, error } = await supabase.rpc('finalizar_asamblea', { p_asamblea: asambleaId })
    setTrabajando(false)
    const respuesta = data as { ok: boolean; error?: string } | null
    if (error || !respuesta) setAviso('No se ha podido finalizar la asamblea. Inténtalo otra vez.')
    else if (!respuesta.ok)
      setAviso(respuesta.error === 'votacion_abierta' ? 'Hay una votación abierta: ciérrala antes de finalizar.' : 'No se puede finalizar la asamblea en su estado actual.')
    await recargar()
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
        {hayEnsayo(asistentes) && <DistintivoEnsayo />}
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
        {resumen.total > 0 && !abierta && (asamblea.estado === 'borrador' || asamblea.estado === 'convocada') && (
          <>
            <p>
              {asamblea.estado === 'convocada'
                ? 'La asamblea está convocada: los socios ya pueden delegar su voto desde el móvil. '
                : ''}
              El día de la asamblea, abre el registro: los socios podrán entrar con el QR y su código. Mientras nadie haya
              llegado, puedes seguir cambiando el orden del día y el censo.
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
            <Link to={`/admin/asambleas/${asambleaId}/delegaciones`} className="rounded-xl border border-verde px-5 py-3 font-semibold text-verde hover:bg-verde/5">
              Delegaciones de voto →
            </Link>
          </div>
        )}
        {asamblea.estado === 'finalizada' && (
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-lg">La asamblea ha finalizado. Los códigos personales y las sesiones de los móviles ya se han borrado.</p>
            <Link to={`/admin/asambleas/${asambleaId}/acta`} className="rounded-xl bg-verde px-5 py-3 font-semibold text-white hover:bg-verde/90">
              Ir al acta →
            </Link>
          </div>
        )}
      </section>

      {abierta && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-quorum">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="titulo-quorum" className="text-xl font-bold">
              Quórum · {asamblea.convocatoria_actual === 'primera' ? 'primera' : 'segunda'} convocatoria
            </h2>
            <p className="text-sm text-tinta/70">
              1.ª a las {horaDe(horaPrimera)} · 2.ª desde las {horaDe(horaSegunda)}
            </p>
          </div>
          <div className="mt-4">
            <PanelQuorum quorum={quorum} />
          </div>

          {abierta && asamblea.estado === 'convocada' && (
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!esHora || !quorum.alcanzado || trabajando}
                onClick={() => void paso('iniciar_asamblea')}
                className="rounded-xl bg-verde px-5 py-3 font-semibold text-white hover:bg-verde/90 disabled:opacity-50"
              >
                Constituir e iniciar la asamblea
              </button>
              {asamblea.convocatoria_actual === 'primera' && (
                <button
                  type="button"
                  disabled={!puedeSegunda || trabajando}
                  onClick={() => void paso('pasar_a_segunda')}
                  className="rounded-xl border border-tinta/20 px-5 py-3 font-semibold hover:bg-crema disabled:opacity-50"
                >
                  Pasar a segunda convocatoria
                </button>
              )}
            </div>
          )}
          {abierta && asamblea.estado === 'convocada' && (
            <p className="mt-3 text-sm text-tinta/70">
              {!esHora
                ? `Se podrá constituir a partir de las ${horaDe(horaActual)}.`
                : !quorum.alcanzado && asamblea.convocatoria_actual === 'primera'
                  ? puedeSegunda
                    ? 'No hay quórum en primera: puedes pasar a segunda convocatoria.'
                    : `Si no se alcanza el quórum, podrás pasar a segunda convocatoria a las ${horaDe(horaSegunda)}.`
                  : quorum.alcanzado
                    ? 'Hay quórum: al constituir, la app guarda la foto del quórum para el acta.'
                    : 'Esperando a que lleguen más socios.'}
            </p>
          )}
          {asamblea.estado === 'en_curso' && asamblea.iniciada_en && (
            <p className="mt-4 rounded-xl bg-verde/10 p-4 font-semibold text-verde">
              Asamblea constituida en {asamblea.convocatoria_actual === 'primera' ? 'primera' : 'segunda'} convocatoria a las{' '}
              {horaDe(new Date(asamblea.iniciada_en))}. Los socios que lleguen ahora también podrán votar.
            </p>
          )}
        </section>
      )}

      {asamblea.estado === 'en_curso' && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-votaciones">
          <h2 id="titulo-votaciones" className="text-xl font-bold">
            Orden del día y votaciones
          </h2>
          <p className="mt-1 text-sm text-tinta/70">
            Abre la votación de cada punto cuando toque. Los socios votan desde su móvil; mientras está abierta solo se ve
            cuántos han votado.
          </p>
          <div className="mt-2">
            <PanelVotaciones asambleaId={asambleaId} posibles={quorum.computables} />
          </div>
          {puntos && ultimoCerrado(puntos) && !puntoAbierto(puntos) && (
            <button type="button" onClick={repetirAnimacion} className="mt-3 rounded-xl border border-tinta/20 px-4 py-2 text-sm font-semibold hover:bg-crema">
              Repetir animación del resultado en la pantalla
            </button>
          )}
        </section>
      )}

      {asamblea.estado === 'en_curso' && turnos && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-turnos">
          <h2 id="titulo-turnos" className="text-xl font-bold">
            Turno de palabra
          </h2>
          <div className="mt-3">
            <PanelTurnos turnos={turnos} minutos={asociacion.minutos_intervencion} />
          </div>
        </section>
      )}

      {asociacion.es_demo && abierta && (
        <ModoEnsayo
          asambleaId={asambleaId}
          puntoAbiertoId={puntos ? (puntoAbierto(puntos)?.id ?? null) : null}
          enCurso={asamblea.estado === 'en_curso'}
        />
      )}

      {asamblea.estado === 'en_curso' && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-finalizar">
          <h2 id="titulo-finalizar" className="text-xl font-bold">
            Finalizar la asamblea
          </h2>
          <p className="mt-1 text-sm text-tinta/70">
            Cuando se hayan tratado todos los puntos. Se guarda la hora de cierre, se borran los códigos personales y las sesiones
            de los móviles, y ya no se puede votar ni registrar a nadie. Después podrás redactar el acta.
          </p>
          <button type="button" disabled={trabajando} onClick={() => void finalizar()} className="mt-4 rounded-xl bg-tinta px-5 py-3 font-semibold text-crema hover:bg-tinta/90 disabled:opacity-50">
            {finalizando ? 'No se puede deshacer. Pulsa otra vez' : 'Finalizar la asamblea'}
          </button>
        </section>
      )}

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
              <thead className="border-b border-tinta/15 text-tinta/70">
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
                  <tr key={a.id} className={a.presente ? '' : 'text-tinta/70'}>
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
          <p className="mt-4 text-xs text-tinta/70">
            «Liberar código» desvincula el móvil que lo usó, por ejemplo si un socio cambia de teléfono o alguien lo usó por
            error. El socio podrá volver a entrar con el mismo código.
          </p>
        </section>
      )}
    </>
  )
}
