import { useCallback, useEffect, useRef, useState } from 'react'

import { supabase } from '../lib/supabase'
import { nombreCanal } from '../lib/canal'
import {
  eleccionComun,
  mensajeVotacion,
  nombreMayoria,
  OPCIONES,
  resultadoDe,
  textoOpcion,
  votosParaEnviar,
  type MiVotacion,
  type Opcion,
} from '../lib/votacion'

const claseOpcion = (elegida: boolean) =>
  `rounded-2xl border-2 px-4 py-5 text-xl font-bold ${elegida ? 'border-verde bg-verde text-white' : 'border-tinta/20 bg-white hover:border-verde'}`

/**
 * Votación en el móvil del socio. Si representa a otros, por defecto vota lo mismo por todos
 * (voto común) y puede elegir votar distinto por cada uno. Siempre pide confirmación.
 */
export default function VotacionSocio({ token }: { token: string }) {
  const [datos, setDatos] = useState<MiVotacion | null>(null)
  const [eleccion, setEleccion] = useState<Record<string, Opcion | undefined>>({})
  const [porSeparado, setPorSeparado] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const puntoVisto = useRef<string | undefined>(undefined)

  const leer = useCallback(
    () =>
      supabase.rpc('mi_votacion', { p_token: token }).then(({ data }) => {
        const nuevos = (data as MiVotacion | null) ?? null
        // Si cambia el punto abierto, se empieza de cero.
        if (nuevos?.punto?.id !== puntoVisto.current) {
          puntoVisto.current = nuevos?.punto?.id
          setEleccion({})
          setPorSeparado(false)
          setConfirmando(false)
          setError(null)
        }
        setDatos(nuevos)
      }),
    [token],
  )

  // Se entera al momento de que se abre o cierra una votación, o de cambios en sus delegaciones.
  useEffect(() => {
    void leer()
    const canal = supabase
      .channel(nombreCanal(`mi-votacion-${token}`))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'puntos_orden' }, () => {
        void leer()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delegaciones' }, () => {
        void leer()
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(canal)
    }
  }, [token, leer])

  if (!datos) return null
  const { punto, votantes, ultimo } = datos
  const pendientes = votantes.filter((v) => !v.ha_votado)
  const votos = votosParaEnviar(votantes, eleccion)
  const completo = pendientes.length > 0 && votos.length === pendientes.length
  const comun = !porSeparado && completo ? votos[0].opcion : undefined
  const yoPendiente = pendientes.some((v) => v.yo)
  const representados = pendientes.filter((v) => !v.yo).length

  async function enviar() {
    if (!punto) return
    setEnviando(true)
    setError(null)
    const { data, error: errorRpc } = await supabase.rpc('emitir_votos', { p_punto: punto.id, p_votos: votos })
    setEnviando(false)
    setConfirmando(false)
    const respuesta = data as { ok: boolean; error?: string } | null
    if (errorRpc || !respuesta) setError(mensajeVotacion(''))
    else if (!respuesta.ok) setError(mensajeVotacion(respuesta.error ?? ''))
    setEleccion({})
    await leer()
  }

  const resultado = ultimo
    ? resultadoDe({
        votos_si: ultimo.si,
        votos_no: ultimo.no,
        votos_abstencion: ultimo.abstencion,
        base_presentes_representados: ultimo.base,
        tipo_mayoria: ultimo.tipo_mayoria,
      })
    : null

  return (
    <section className="mt-6" aria-live="polite">
      {!punto && (
        <div className="rounded-2xl bg-white p-5 ring-1 ring-tinta/10">
          <p className="font-semibold">Ahora no hay ninguna votación abierta.</p>
          {ultimo && resultado && (
            <div className="mt-3">
              <p className="text-sm text-tinta/70">Último resultado</p>
              <p className="font-semibold">
                {ultimo.orden}. {ultimo.titulo}
              </p>
              <p className="tabular-nums">
                Sí {ultimo.si} · No {ultimo.no} · Abstención {ultimo.abstencion}
              </p>
              <p className={`mt-1 font-bold ${ultimo.aprobado ? 'text-verde' : 'text-naranja'}`}>{resultado.explicacion}</p>
            </div>
          )}
        </div>
      )}

      {punto && (
        <div className="rounded-2xl bg-white p-5 ring-2 ring-ambar">
          <p className="text-sm font-semibold uppercase tracking-wide text-ambar">Votación abierta</p>
          <h2 className="mt-1 text-xl font-extrabold">
            {punto.orden}. {punto.titulo}
          </h2>
          {punto.descripcion && <p className="mt-1 text-tinta/80">{punto.descripcion}</p>}
          <p className="mt-2 text-sm text-tinta/70">
            {nombreMayoria(punto.tipo_mayoria)} · {punto.secreta ? 'voto secreto' : 'voto nominal'}
          </p>

          {error && (
            <p className="mt-3 font-semibold text-naranja" role="alert">
              {error}
            </p>
          )}

          {votantes.length === 0 && <p className="mt-4 rounded-xl bg-ambar/15 p-4">Según el censo no tienes derecho a voto en esta asamblea.</p>}

          {votantes.length > 0 && pendientes.length === 0 && (
            <p className="mt-4 rounded-xl bg-verde/10 p-4 font-semibold text-verde">
              Voto registrado. El resultado aparecerá aquí cuando se cierre la votación.
            </p>
          )}

          {pendientes.length > 0 && !confirmando && (
            <>
              {!porSeparado && (
                <>
                  {representados > 0 && (
                    <p className="mt-4">
                      {yoPendiente ? 'Tu voto contará por ti y por' : 'Votas en nombre de'} {representados}{' '}
                      {representados === 1 ? 'representado' : 'representados'}.
                    </p>
                  )}
                  <div className="mt-4 grid gap-3">
                    {OPCIONES.map((o) => (
                      <button key={o.valor} type="button" aria-pressed={comun === o.valor} onClick={() => setEleccion(eleccionComun(votantes, o.valor))} className={claseOpcion(comun === o.valor)}>
                        {o.texto}
                      </button>
                    ))}
                  </div>
                  {pendientes.length > 1 && (
                    <button type="button" onClick={() => setPorSeparado(true)} className="mt-4 text-sm font-semibold text-verde underline">
                      Votar distinto por cada uno
                    </button>
                  )}
                </>
              )}
              {porSeparado && (
                <div className="mt-4 space-y-4">
                  {pendientes.map((v) => (
                    <fieldset key={v.participante}>
                      <legend className="font-semibold">{v.yo ? `Tu voto (${v.nombre})` : `En nombre de ${v.nombre}`}</legend>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {OPCIONES.map((o) => (
                          <button
                            key={o.valor}
                            type="button"
                            aria-pressed={eleccion[v.participante] === o.valor}
                            onClick={() => setEleccion((e) => ({ ...e, [v.participante]: o.valor }))}
                            className={`rounded-xl border-2 px-2 py-3 font-bold ${eleccion[v.participante] === o.valor ? 'border-verde bg-verde text-white' : 'border-tinta/20 bg-white'}`}
                          >
                            {o.texto}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                  <button type="button" onClick={() => { setPorSeparado(false); setEleccion({}) }} className="text-sm font-semibold text-verde underline">
                    Votar lo mismo por todos
                  </button>
                </div>
              )}
              <button type="button" disabled={!completo} onClick={() => setConfirmando(true)} className="mt-5 w-full rounded-xl bg-tinta px-5 py-4 text-lg font-bold text-crema disabled:opacity-40">
                Continuar
              </button>
            </>
          )}

          {pendientes.length > 0 && confirmando && (
            <div className="mt-4 rounded-xl bg-crema p-4">
              <p className="font-semibold">Revisa tu voto. Una vez enviado no se puede cambiar.</p>
              <ul className="mt-2 space-y-1">
                {votos.map((v) => (
                  <li key={v.participante}>
                    {votantes.find((x) => x.participante === v.participante)?.yo ? 'Tú' : votantes.find((x) => x.participante === v.participante)?.nombre}:{' '}
                    <strong>{textoOpcion(v.opcion)}</strong>
                  </li>
                ))}
              </ul>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setConfirmando(false)} className="rounded-xl border-2 border-tinta/20 px-4 py-3 font-bold">
                  Cambiar
                </button>
                <button type="button" disabled={enviando} onClick={() => void enviar()} className="rounded-xl bg-verde px-4 py-3 font-bold text-white disabled:opacity-50">
                  {enviando ? 'Enviando…' : 'Confirmar voto'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
