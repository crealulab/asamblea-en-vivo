import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { Link, useParams } from 'react-router'

import { hoyEnMadrid, NOMBRE_ESTADO, sePuedeEditar, type EstadoAsamblea } from '../../lib/asamblea'
import { codigoLegible, generarCodigos, leerCenso, type ResultadoCenso, type SocioCsv } from '../../lib/censo'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import { anonimizarSocio, estaAnonimizado, exportarDatosSocio, mensajeDerechos } from '../../lib/derechos'
import { enviarConvocatoria, mensajeEnvio, type RespuestaEnvio } from '../../lib/envioConvocatoria'
import { supabase } from '../../lib/supabase'

/** Participante con los datos de su socio (Supabase une las dos tablas por socio_id). */
interface Participante {
  id: string
  derecho_voto: boolean
  codigo_acceso: string | null
  presente: boolean
  socios: { id: string; numero_socio: string; nombre: string; apellidos: string; email: string | null } | null
}

const claseBoton = 'rounded-xl px-5 py-3 font-semibold disabled:opacity-50'

/** Censo de una asamblea: importar el CSV, revisar errores y generar los códigos personales. */
export default function CensoAsamblea() {
  const { asambleaId = '' } = useParams()
  const { asociacion } = useContextoAdmin()

  const [asamblea, setAsamblea] = useState<{ titulo: string; estado: EstadoAsamblea } | null>(null)
  const [participantes, setParticipantes] = useState<Participante[]>([])
  const [sociosGuardados, setSociosGuardados] = useState<number | null>(null)
  const [nombreArchivo, setNombreArchivo] = useState('')
  const [lectura, setLectura] = useState<ResultadoCenso | null>(null)
  const [origenPendiente, setOrigenPendiente] = useState<'csv' | 'censo_guardado' | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [confirmarAnonimizar, setConfirmarAnonimizar] = useState<string | null>(null)
  const [trabajandoSocio, setTrabajandoSocio] = useState<string | null>(null)
  const [confirmarEnvio, setConfirmarEnvio] = useState(false)
  const [envio, setEnvio] = useState<{ respuesta: RespuestaEnvio; reenvio: boolean } | null>(null)
  const [confirmarConvocar, setConfirmarConvocar] = useState(false)
  const [avisoConvocar, setAvisoConvocar] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    const [a, p, s] = await Promise.all([
      supabase.from('asambleas').select('titulo, estado').eq('id', asambleaId).maybeSingle(),
      supabase
        .from('participantes')
        .select('id, derecho_voto, codigo_acceso, presente, socios(id, numero_socio, nombre, apellidos, email)')
        .eq('asamblea_id', asambleaId)
        .returns<Participante[]>(),
      supabase
        .from('socios')
        .select('id', { count: 'exact', head: true })
        .eq('asociacion_id', asociacion.id)
        .eq('activo', true),
    ])
    return { asamblea: a.data, participantes: p.data ?? [], socios: s.count }
  }, [asambleaId, asociacion.id])

  async function exportar(socio: NonNullable<Participante['socios']>) {
    setMensaje(null)
    setTrabajandoSocio(socio.id)
    const r = await exportarDatosSocio(socio.id, socio.numero_socio)
    setTrabajandoSocio(null)
    setMensaje(
      r.ok
        ? { tipo: 'ok', texto: `Descargados los datos del socio nº ${socio.numero_socio}. Entrégaselos por un canal seguro.` }
        : { tipo: 'error', texto: mensajeDerechos(r.error) },
    )
  }

  async function anonimizar(socio: NonNullable<Participante['socios']>) {
    if (confirmarAnonimizar !== socio.id) {
      setConfirmarAnonimizar(socio.id)
      return
    }
    setConfirmarAnonimizar(null)
    setMensaje(null)
    setTrabajandoSocio(socio.id)
    const r = await anonimizarSocio(socio.id)
    setTrabajandoSocio(null)
    if (!r.ok) {
      setMensaje({ tipo: 'error', texto: mensajeDerechos(r.error) })
      return
    }
    setMensaje({ tipo: 'ok', texto: `Socio nº ${socio.numero_socio} anonimizado. Las actas definitivas no cambian.` })
    aplicar(await cargar())
  }

  function aplicar(datos: Awaited<ReturnType<typeof cargar>>) {
    setAsamblea(datos.asamblea)
    // Ordenados por número de socio, como en el libro de socios.
    setParticipantes(
      [...datos.participantes].sort((x, y) =>
        (x.socios?.numero_socio ?? '').localeCompare(y.socios?.numero_socio ?? '', 'es', { numeric: true }),
      ),
    )
    setSociosGuardados(datos.socios)
  }

  useEffect(() => {
    let activo = true
    cargar().then((datos) => {
      if (activo) aplicar(datos)
    })
    return () => {
      activo = false
    }
  }, [cargar])

  if (!asamblea) return <p role="status" className="text-tinta/70">Cargando el censo…</p>

  const editable = sePuedeEditar(asamblea.estado) && !participantes.some((p) => p.presente)
  const hayCenso = participantes.length > 0
  const conEmail = participantes.filter((p) => p.codigo_acceso && p.socios?.email).length
  const convocada = asamblea.estado === 'convocada' || asamblea.estado === 'en_curso'

  /** Marca la asamblea como convocada (dos clics). No abre el registro: eso se hace en la sala el día de la asamblea. */
  async function convocar() {
    if (!confirmarConvocar) {
      setConfirmarConvocar(true)
      return
    }
    setConfirmarConvocar(false)
    setAvisoConvocar(null)
    const { error } = await supabase.from('asambleas').update({ estado: 'convocada' }).eq('id', asambleaId).eq('estado', 'borrador')
    if (error) {
      setAvisoConvocar('No se ha podido marcar como convocada. Inténtalo otra vez.')
      return
    }
    // La fecha de envío de la convocatoria, para el acta, si no se había puesto al crear la asamblea.
    await supabase.from('asambleas').update({ convocada_en: hoyEnMadrid() }).eq('id', asambleaId).is('convocada_en', null)
    aplicar(await cargar())
  }

  async function enviar(participanteId?: string) {
    if (!participanteId && !confirmarEnvio) {
      setConfirmarEnvio(true)
      return
    }
    setConfirmarEnvio(false)
    setEnvio(null)
    setTrabajandoSocio(participanteId ?? 'todos')
    const respuesta = await enviarConvocatoria(asambleaId, participanteId)
    setTrabajandoSocio(null)
    setEnvio({ respuesta, reenvio: Boolean(participanteId) })
  }
  const conVoto = participantes.filter((p) => p.derecho_voto).length

  async function elegirArchivo(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0]
    setMensaje(null)
    setOrigenPendiente(null)
    if (!archivo) return
    setNombreArchivo(archivo.name)
    setLectura(leerCenso(await archivo.text()))
    evento.target.value = '' // Permite volver a elegir el mismo archivo después de corregirlo.
  }

  /** Socios que se van a usar: los del CSV (se guardan o actualizan en el censo) o los ya guardados. */
  async function obtenerSocios(origen: 'csv' | 'censo_guardado') {
    if (origen === 'csv') {
      const filas = (lectura?.socios ?? []).map((s: SocioCsv) => ({ ...s, asociacion_id: asociacion.id, activo: true }))
      return supabase
        .from('socios')
        .upsert(filas, { onConflict: 'asociacion_id,numero_socio' })
        .select('id, derecho_voto')
    }
    return supabase.from('socios').select('id, derecho_voto').eq('asociacion_id', asociacion.id).eq('activo', true)
  }

  async function importar(origen: 'csv' | 'censo_guardado') {
    // Si ya hay censo, primero se pide confirmación en pantalla (los códigos anteriores dejarán de valer).
    if (hayCenso && origenPendiente !== origen) {
      setOrigenPendiente(origen)
      return
    }
    setOrigenPendiente(null)
    setTrabajando(true)
    setMensaje(null)

    const socios = await obtenerSocios(origen)
    if (socios.error || !socios.data || socios.data.length === 0) return fallo()

    const borrado = await supabase.from('participantes').delete().eq('asamblea_id', asambleaId)
    if (borrado.error) return fallo()

    // Foto del censo para esta asamblea: derecho a voto de hoy y un código distinto para cada socio.
    const codigos = generarCodigos(socios.data.length)
    const filas = socios.data.map((s, i) => ({
      asamblea_id: asambleaId,
      socio_id: s.id,
      derecho_voto: s.derecho_voto,
      codigo_acceso: codigos[i],
    }))
    const insertados = await supabase.from('participantes').insert(filas)
    if (insertados.error) return fallo()

    const conDerecho = filas.filter((f) => f.derecho_voto).length
    await supabase.from('registro_eventos').insert({
      asamblea_id: asambleaId,
      tipo: 'censo_importado',
      detalle: { origen, socios: filas.length, con_voto: conDerecho, archivo: origen === 'csv' ? nombreArchivo : null },
    })

    aplicar(await cargar())
    setLectura(null)
    setTrabajando(false)
    setMensaje({ tipo: 'ok', texto: `Censo listo: ${filas.length} socios, ${conDerecho} con derecho a voto. Códigos generados.` })
  }

  function fallo() {
    setTrabajando(false)
    setMensaje({ tipo: 'error', texto: 'No se ha podido guardar el censo. Comprueba la conexión e inténtalo otra vez.' })
  }

  const csvValido = lectura !== null && lectura.columnasFaltan.length === 0 && lectura.errores.length === 0 && lectura.socios.length > 0

  return (
    <>
      <Link to={`/admin/asambleas/${asambleaId}`} className="text-sm font-semibold text-verde hover:underline">
        ← {asamblea.titulo}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold">Censo y códigos</h1>
        <span className="rounded-full bg-tinta/10 px-3 py-1 text-sm font-semibold">{NOMBRE_ESTADO[asamblea.estado]}</span>
      </div>

      <p className="mt-4 max-w-3xl rounded-xl bg-white p-4 text-sm text-tinta/80 ring-1 ring-tinta/10">
        <strong>Protección de datos.</strong> Solo se guardan el número de socio, el nombre, los apellidos, el email (opcional)
        y si tiene derecho a voto: nada de DNI, teléfono ni dirección. La asociación los trata para llevar su relación de
        socios y celebrar sus asambleas (art. 14 de la Ley Orgánica 1/2002). Los códigos personales solo los ve la
        secretaría y se borran al terminar la asamblea. No añadas columnas con datos de salud, ideología, religión,
        afiliación sindical u otras categorías especiales.{' '}
        <Link to="/privacidad" className="font-semibold text-verde underline">
          Más información
        </Link>
      </p>

      {mensaje && (
        <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`mt-6 rounded-xl p-4 font-semibold ${mensaje.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}>
          {mensaje.texto}
        </p>
      )}

      {!editable && (
        <p className="mt-6 rounded-xl bg-ambar/15 p-4" role="note">
          El censo ya no se puede cambiar: la asamblea ha empezado o hay socios registrados como presentes.
        </p>
      )}

      {editable && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-importar">
          <h2 id="titulo-importar" className="text-xl font-bold">
            {hayCenso ? 'Cambiar el censo' : 'Cargar el censo'}
          </h2>
          <p className="mt-1 text-sm text-tinta/70">
            Sube un CSV con las columnas <code>numero_socio, nombre, apellidos, email, derecho_voto</code> (si/no). Vale
            separado por comas o por punto y coma.{' '}
            <a href="/ejemplos/censo-ejemplo.csv" download className="font-semibold text-verde underline">
              Descargar un ejemplo
            </a>
          </p>

          <label className="mt-4 block">
            <span className="sr-only">Archivo CSV del censo</span>
            <input type="file" accept=".csv,text/csv" onChange={elegirArchivo} className="block w-full text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-verde file:px-4 file:py-2 file:font-semibold file:text-white" />
          </label>

          {lectura && <VistaPrevia lectura={lectura} nombreArchivo={nombreArchivo} />}

          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" disabled={!csvValido || trabajando} onClick={() => void importar('csv')} className={`${claseBoton} bg-verde text-white hover:bg-verde/90`}>
              {trabajando ? 'Guardando…' : csvValido ? `Importar ${lectura.socios.length} socios y generar códigos` : 'Importar y generar códigos'}
            </button>
            {sociosGuardados !== null && sociosGuardados > 0 && (
              <button type="button" disabled={trabajando} onClick={() => void importar('censo_guardado')} className={`${claseBoton} border border-tinta/20 hover:bg-crema`}>
                Usar el censo guardado ({sociosGuardados} socios activos)
              </button>
            )}
          </div>

          {origenPendiente && (
            <div className="mt-4 rounded-xl bg-naranja/10 p-4" role="alert">
              <p className="font-semibold text-naranja">
                Esta asamblea ya tiene censo. Si continúas, se sustituye y se generan códigos nuevos: las tarjetas que hayas
                impreso dejarán de valer.
              </p>
              <div className="mt-3 flex gap-3">
                <button type="button" onClick={() => void importar(origenPendiente)} className={`${claseBoton} bg-naranja text-white`}>
                  Sí, sustituir el censo
                </button>
                <button type="button" onClick={() => setOrigenPendiente(null)} className={`${claseBoton} border border-tinta/20`}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-censo">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-censo" className="text-xl font-bold">
            Censo de esta asamblea
          </h2>
          {hayCenso && (
            <Link to={`/admin/asambleas/${asambleaId}/tarjetas`} className="rounded-xl bg-tinta px-4 py-2 font-semibold text-crema hover:bg-tinta/90">
              Imprimir tarjetas con los códigos
            </Link>
          )}
        </div>
        {!hayCenso && <p className="mt-3 text-tinta/70">Todavía no hay censo. Súbelo arriba.</p>}
        {hayCenso && (
          <div className="mt-4 rounded-xl bg-crema p-4" aria-labelledby="titulo-envio">
            <h3 id="titulo-envio" className="font-bold">
              Enviar la convocatoria por email
            </h3>
            <p className="mt-1 text-sm text-tinta/80">
              Cada socio con email recibe la fecha, el lugar, el orden del día, <strong>su código personal</strong> y el enlace
              directo a la asamblea. {conEmail} de {participantes.length} socios tienen email; a los demás entrégales la tarjeta
              impresa.
            </p>
            {!convocada && (
              <div className="mt-3 rounded-xl bg-white p-4 ring-1 ring-tinta/10">
                <p className="text-sm">
                  <strong>Paso 1: marca la asamblea como convocada.</strong> Así podrás enviar la convocatoria y los socios podrán
                  delegar su voto desde el móvil. El registro de asistencia no se abre: eso se hace en la sala el día de la
                  asamblea.
                </p>
                <button
                  type="button"
                  onClick={() => void convocar()}
                  className={`mt-3 ${claseBoton} ${confirmarConvocar ? 'bg-naranja text-white' : 'bg-tinta text-crema hover:bg-tinta/90'}`}
                >
                  {confirmarConvocar ? '¿Seguro? Pulsa otra vez para marcarla como convocada' : 'Marcar como convocada'}
                </button>
                {avisoConvocar && (
                  <p className="mt-2 text-sm font-semibold text-naranja" role="alert">
                    {avisoConvocar}
                  </p>
                )}
              </div>
            )}
            <button
              type="button"
              disabled={!convocada || conEmail === 0 || trabajandoSocio !== null}
              onClick={() => void enviar()}
              className={`mt-3 ${claseBoton} ${confirmarEnvio ? 'bg-naranja text-white' : 'bg-verde text-white hover:bg-verde/90'}`}
            >
              {trabajandoSocio === 'todos'
                ? 'Enviando…'
                : confirmarEnvio
                  ? `¿Enviar a ${conEmail} socios? Pulsa otra vez`
                  : `Enviar la convocatoria a ${conEmail} ${conEmail === 1 ? 'socio' : 'socios'}`}
            </button>
            {envio && (
              <div className="mt-3" role={envio.respuesta.ok ? 'status' : 'alert'}>
                <p className={`font-semibold ${envio.respuesta.ok ? 'text-verde' : 'text-naranja'}`}>{mensajeEnvio(envio.respuesta, envio.reenvio)}</p>
                {envio.respuesta.vistaPrevia && !envio.respuesta.enviado && (
                  <div className="mt-2 rounded-xl bg-white p-4 text-sm ring-1 ring-tinta/10">
                    <p>
                      <strong>Para:</strong> {envio.respuesta.vistaPrevia.para}
                    </p>
                    <p>
                      <strong>Asunto:</strong> {envio.respuesta.vistaPrevia.asunto}
                    </p>
                    <pre className="mt-2 font-sans whitespace-pre-wrap">{envio.respuesta.vistaPrevia.texto}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {hayCenso && (
          <>
            <p className="mt-2 text-tinta/70">
              {participantes.length} socios · <strong>{conVoto} con derecho a voto</strong> · {participantes.length - conVoto} sin
              derecho a voto (pueden asistir, pero no cuentan para el quórum ni votan)
            </p>
            <p className="mt-3 max-w-3xl text-sm text-tinta/70">
              <strong>Derechos de los socios.</strong> «Exportar sus datos» descarga un archivo con su ficha, asistencias,
              delegaciones y votos nominales (acceso y portabilidad). «Anonimizar» borra su nombre, apellidos y email y le da de baja:
              no se puede deshacer. Los recuentos y las actas definitivas no cambian, porque la asociación debe conservarlos
              (art. 17.3.b RGPD).
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-tinta/15 text-tinta/70">
                  <tr>
                    <th className="py-2 pr-3">Nº</th>
                    <th className="py-2 pr-3">Socio</th>
                    <th className="py-2 pr-3">Voto</th>
                    <th className="py-2 pr-3">Código</th>
                    <th className="py-2">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tinta/10">
                  {participantes.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 tabular-nums">{p.socios?.numero_socio}</td>
                      <td className="py-2 pr-3">
                        {p.socios?.nombre} {p.socios?.apellidos}
                      </td>
                      <td className="py-2 pr-3">{p.derecho_voto ? 'Sí' : <span className="text-tinta/70">No</span>}</td>
                      <td className="py-2 pr-3 font-mono font-semibold tracking-wider">{p.codigo_acceso ? codigoLegible(p.codigo_acceso) : '—'}</td>
                      <td className="py-2">
                        {p.socios && (
                          <div className="flex flex-wrap gap-2">
                            {convocada && p.codigo_acceso && p.socios.email && (
                              <button
                                type="button"
                                disabled={trabajandoSocio !== null}
                                onClick={() => void enviar(p.id)}
                                aria-label={`Reenviar el código al socio nº ${p.socios.numero_socio}`}
                                className="rounded-lg border border-verde/40 px-2 py-1 text-xs font-semibold text-verde hover:bg-verde/5 disabled:opacity-50"
                              >
                                {trabajandoSocio === p.id ? 'Enviando…' : 'Reenviar código'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={trabajandoSocio !== null}
                              onClick={() => p.socios && void exportar(p.socios)}
                              aria-label={`Exportar los datos del socio nº ${p.socios.numero_socio}`}
                              className="rounded-lg border border-tinta/20 px-2 py-1 text-xs font-semibold hover:bg-crema disabled:opacity-50"
                            >
                              Exportar sus datos
                            </button>
                            {!estaAnonimizado(p.socios.nombre) && (
                              <button
                                type="button"
                                disabled={trabajandoSocio !== null}
                                onClick={() => p.socios && void anonimizar(p.socios)}
                                aria-label={`Anonimizar al socio nº ${p.socios.numero_socio}`}
                                className={`rounded-lg px-2 py-1 text-xs font-semibold disabled:opacity-50 ${
                                  confirmarAnonimizar === p.socios.id
                                    ? 'bg-naranja text-white'
                                    : 'border border-naranja/40 text-naranja hover:bg-naranja/5'
                                }`}
                              >
                                {confirmarAnonimizar === p.socios.id ? 'No se puede deshacer. ¿Seguro?' : 'Anonimizar'}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  )
}

/** Resumen del CSV leído: cuántos socios hay y qué líneas tienen errores. */
function VistaPrevia({ lectura, nombreArchivo }: { lectura: ResultadoCenso; nombreArchivo: string }) {
  if (lectura.columnasFaltan.length > 0) {
    return (
      <p className="mt-4 rounded-xl bg-naranja/10 p-4 font-medium text-naranja" role="alert">
        A «{nombreArchivo}» le faltan estas columnas en la primera línea: {lectura.columnasFaltan.join(', ')}.
      </p>
    )
  }
  const conVoto = lectura.socios.filter((s) => s.derecho_voto).length
  return (
    <div className="mt-4 space-y-3" aria-live="polite">
      <p className="rounded-xl bg-crema p-4">
        <strong>{nombreArchivo}</strong>: {lectura.totalFilas} filas · {lectura.socios.length} correctas ({conVoto} con
        derecho a voto) · <span className={lectura.errores.length ? 'font-bold text-naranja' : ''}>{lectura.errores.length} con errores</span>
      </p>
      {lectura.errores.length > 0 && (
        <div className="rounded-xl border-2 border-naranja/40 p-4" role="alert">
          <p className="font-bold text-naranja">Corrige estas líneas en el archivo y vuelve a subirlo:</p>
          <ul className="mt-2 space-y-1 text-sm">
            {lectura.errores.map((e) => (
              <li key={e.linea}>
                <strong>Línea {e.linea}</strong>
                {e.numeroSocio && ` (socio ${e.numeroSocio})`}: {e.mensajes.join(' ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      {lectura.errores.length === 0 && lectura.socios.length === 0 && (
        <p className="text-naranja" role="alert">
          El archivo no tiene ningún socio.
        </p>
      )}
    </div>
  )
}
