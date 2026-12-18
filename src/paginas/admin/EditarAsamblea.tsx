import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import {
  borradorAFila,
  borradorVacio,
  cambiarMateria,
  COLUMNAS_ASAMBLEA,
  filaABorrador,
  filaAPunto,
  moverPunto,
  NOMBRE_ESTADO,
  NOMBRE_MATERIA,
  puntosAFilas,
  puntoVacio,
  sePuedeEditar,
  validarAsamblea,
  type BorradorAsamblea,
  type BorradorPunto,
  type EstadoAsamblea,
  type FilaAsamblea,
  type FilaPunto,
} from '../../lib/asamblea'
import { filaAReglas } from '../../lib/asociacion'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import { supabase } from '../../lib/supabase'
import type { Materia, TipoMayoria } from '../../reglas'

const claseCampo =
  'mt-1 w-full rounded-xl border border-tinta/20 bg-white px-3 py-2 focus:border-verde focus:outline-none focus:ring-2 focus:ring-verde/40 disabled:bg-tinta/5'

function Campo({ id, etiqueta, ayuda, error, children }: { id: string; etiqueta: string; ayuda?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {etiqueta}
      </label>
      {ayuda && <p className="text-sm text-tinta/60">{ayuda}</p>}
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-medium text-naranja">
          {error}
        </p>
      )}
    </div>
  )
}

/** La ruta decide si es una asamblea nueva o una existente; la «key» reinicia el formulario al cambiar. */
export default function EditarAsamblea() {
  const { asambleaId } = useParams()
  return <FormularioAsamblea key={asambleaId ?? 'nueva'} asambleaId={asambleaId ?? null} />
}

function FormularioAsamblea({ asambleaId }: { asambleaId: string | null }) {
  const { asociacion } = useContextoAdmin()
  const reglas = filaAReglas(asociacion)
  const navegar = useNavigate()
  const ubicacion = useLocation()

  const [cargando, setCargando] = useState(asambleaId !== null)
  const [noEncontrada, setNoEncontrada] = useState(false)
  const [estado, setEstado] = useState<EstadoAsamblea>('borrador')
  const [datos, setDatos] = useState<BorradorAsamblea>(borradorVacio)
  const [puntos, setPuntos] = useState<BorradorPunto[]>(() => [puntoVacio()])
  const [intentado, setIntentado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  // La fecha de hoy se toma una vez al abrir la pantalla (para avisar de fechas pasadas).
  const [hoy] = useState(() => new Date())
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(
    (ubicacion.state as { creada?: boolean } | null)?.creada ? { tipo: 'ok', texto: 'Asamblea creada.' } : null,
  )

  // Si es una asamblea existente, se leen sus datos y su orden del día.
  useEffect(() => {
    if (!asambleaId) return
    Promise.all([
      supabase.from('asambleas').select(COLUMNAS_ASAMBLEA).eq('id', asambleaId).maybeSingle<FilaAsamblea>(),
      supabase
        .from('puntos_orden')
        .select('orden, titulo, descripcion, requiere_votacion, materia, tipo_mayoria, votacion_secreta')
        .eq('asamblea_id', asambleaId)
        .order('orden')
        .returns<FilaPunto[]>(),
    ]).then(([asamblea, orden]) => {
      if (!asamblea.data) {
        setNoEncontrada(true)
      } else {
        setDatos(filaABorrador(asamblea.data))
        setEstado(asamblea.data.estado)
        setPuntos((orden.data ?? []).map(filaAPunto))
      }
      setCargando(false)
    })
  }, [asambleaId])

  if (cargando) return <p role="status" className="text-tinta/70">Cargando la asamblea…</p>
  if (noEncontrada) {
    return (
      <p className="rounded-xl bg-naranja/10 p-4 font-medium text-naranja" role="alert">
        No existe esta asamblea o no es de tu asociación. <Link to="/admin" className="underline">Volver al inicio</Link>
      </p>
    )
  }

  const editable = sePuedeEditar(estado)
  const validacion = validarAsamblea(datos, puntos, reglas, hoy)
  const errores = intentado ? validacion.errores : {}
  const erroresPuntos = intentado ? validacion.erroresPuntos : {}

  function cambiarDato<K extends keyof BorradorAsamblea>(campo: K, valor: BorradorAsamblea[K]) {
    setDatos((anterior) => ({ ...anterior, [campo]: valor }))
    setMensaje(null)
  }

  function cambiarPunto(clave: string, cambio: (p: BorradorPunto) => BorradorPunto) {
    setPuntos((lista) => lista.map((p) => (p.clave === clave ? cambio(p) : p)))
    setMensaje(null)
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setIntentado(true)
    setMensaje(null)
    if (!validacion.valido) {
      setMensaje({ tipo: 'error', texto: 'Revisa los campos marcados en naranja.' })
      return
    }
    setGuardando(true)
    const fila = borradorAFila(datos)
    let id = asambleaId

    if (id === null) {
      const { data, error } = await supabase
        .from('asambleas')
        .insert({ ...fila, asociacion_id: asociacion.id })
        .select('id')
        .single<{ id: string }>()
      if (error || !data) return terminarConError()
      id = data.id
    } else {
      const { data, error } = await supabase.from('asambleas').update(fila).eq('id', id).select('id')
      if (error || !data || data.length === 0) return terminarConError()
      // El orden del día se sustituye entero: se borran los puntos y se vuelven a crear en el orden nuevo.
      const borrado = await supabase.from('puntos_orden').delete().eq('asamblea_id', id)
      if (borrado.error) return terminarConError()
    }

    const insertados = await supabase.from('puntos_orden').insert(puntosAFilas(id, puntos))
    if (insertados.error) return terminarConError()

    // Queda constancia en el registro de la asamblea (sirve para justificar el acta).
    await supabase
      .from('registro_eventos')
      .insert({ asamblea_id: id, tipo: asambleaId ? 'asamblea_editada' : 'asamblea_creada', detalle: { puntos: puntos.length } })

    setGuardando(false)
    setIntentado(false)
    if (asambleaId === null) {
      navegar(`/admin/asambleas/${id}`, { replace: true, state: { creada: true } })
    } else {
      setMensaje({ tipo: 'ok', texto: 'Cambios guardados.' })
    }
  }

  function terminarConError() {
    setGuardando(false)
    setMensaje({
      tipo: 'error',
      texto: 'No se ha podido guardar. Comprueba la conexión y vuelve a pulsar Guardar: lo que has escrito sigue aquí.',
    })
  }

  return (
    <>
      <Link to="/admin" className="text-sm font-semibold text-verde hover:underline">
        ← Mis asambleas
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold">{asambleaId ? datos.titulo || 'Asamblea' : 'Nueva asamblea'}</h1>
        {asambleaId && (
          <span className="rounded-full bg-tinta/10 px-3 py-1 text-sm font-semibold">{NOMBRE_ESTADO[estado]}</span>
        )}
      </div>
      {asambleaId && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to={`/admin/asambleas/${asambleaId}/censo`} className="rounded-xl border border-verde px-4 py-2 font-semibold text-verde hover:bg-verde/5">
            Censo y códigos personales →
          </Link>
          <Link to={`/admin/asambleas/${asambleaId}/sala`} className="rounded-xl border border-verde px-4 py-2 font-semibold text-verde hover:bg-verde/5">
            Sala, QR y asistencia →
          </Link>
        </div>
      )}
      {!editable && (
        <p className="mt-4 rounded-xl bg-ambar/15 p-4" role="note">
          Esta asamblea ya ha empezado o ha terminado: sus datos y su orden del día no se pueden cambiar.
        </p>
      )}

      <form onSubmit={guardar} noValidate className="mt-6 space-y-6">
        <fieldset disabled={!editable} className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <legend className="sr-only">Datos de la asamblea</legend>
          <h2 className="text-xl font-bold">Datos de la reunión</h2>

          <Campo id="titulo" etiqueta="Título" error={errores.titulo}>
            <input id="titulo" value={datos.titulo} onChange={(e) => cambiarDato('titulo', e.target.value)} className={claseCampo} aria-invalid={Boolean(errores.titulo)} />
          </Campo>

          <div className="grid gap-5 sm:grid-cols-2">
            <Campo id="tipo" etiqueta="Tipo">
              <select id="tipo" value={datos.tipo} onChange={(e) => cambiarDato('tipo', e.target.value as BorradorAsamblea['tipo'])} className={claseCampo}>
                <option value="ordinaria">Ordinaria</option>
                <option value="extraordinaria">Extraordinaria</option>
              </select>
            </Campo>
            <Campo id="lugar" etiqueta="Lugar">
              <input id="lugar" value={datos.lugar} onChange={(e) => cambiarDato('lugar', e.target.value)} className={claseCampo} />
            </Campo>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Campo id="fecha" etiqueta="Fecha" error={errores.fecha}>
              <input id="fecha" type="date" value={datos.fecha} onChange={(e) => cambiarDato('fecha', e.target.value)} className={claseCampo} aria-invalid={Boolean(errores.fecha)} />
            </Campo>
            <Campo id="horaPrimera" etiqueta="1.ª convocatoria" error={errores.horaPrimera}>
              <input id="horaPrimera" type="time" value={datos.horaPrimera} onChange={(e) => cambiarDato('horaPrimera', e.target.value)} className={claseCampo} aria-invalid={Boolean(errores.horaPrimera)} />
            </Campo>
            <Campo id="horaSegunda" etiqueta="2.ª convocatoria" ayuda={`Al menos ${reglas.minutosEntreConvocatorias} min después`} error={errores.horaSegunda}>
              <input id="horaSegunda" type="time" value={datos.horaSegunda} onChange={(e) => cambiarDato('horaSegunda', e.target.value)} className={claseCampo} aria-invalid={Boolean(errores.horaSegunda)} />
            </Campo>
          </div>

          <Campo
            id="convocadaEn"
            etiqueta="Fecha de envío de la convocatoria"
            ayuda={`Déjalo vacío hasta enviarla. Se exigen ${reglas.diasAntelacionConvocatoria} días de antelación.`}
            error={errores.convocadaEn}
          >
            <input id="convocadaEn" type="date" value={datos.convocadaEn} onChange={(e) => cambiarDato('convocadaEn', e.target.value)} className={`${claseCampo} sm:max-w-xs`} aria-invalid={Boolean(errores.convocadaEn)} />
          </Campo>

          <div className="grid gap-5 sm:grid-cols-2">
            <Campo id="presidente" etiqueta="Presidencia" ayuda="Firma el visto bueno del acta">
              <input id="presidente" value={datos.presidente} onChange={(e) => cambiarDato('presidente', e.target.value)} className={claseCampo} />
            </Campo>
            <Campo id="secretario" etiqueta="Secretaría" ayuda="Firma el acta">
              <input id="secretario" value={datos.secretario} onChange={(e) => cambiarDato('secretario', e.target.value)} className={claseCampo} />
            </Campo>
          </div>
        </fieldset>

        <fieldset disabled={!editable} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <legend className="sr-only">Orden del día</legend>
          <h2 className="text-xl font-bold">Orden del día</h2>
          {errores.puntos && <p className="mt-2 text-sm font-medium text-naranja">{errores.puntos}</p>}

          <ol className="mt-4 space-y-4">
            {puntos.map((punto, i) => (
              <li key={punto.clave} className="rounded-xl border border-tinta/15 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-verde">Punto {i + 1}</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setPuntos((l) => moverPunto(l, i, -1))} disabled={i === 0} aria-label={`Subir el punto ${i + 1}`} className="rounded-lg border border-tinta/20 px-2 py-1 disabled:opacity-30">
                      ↑
                    </button>
                    <button type="button" onClick={() => setPuntos((l) => moverPunto(l, i, 1))} disabled={i === puntos.length - 1} aria-label={`Bajar el punto ${i + 1}`} className="rounded-lg border border-tinta/20 px-2 py-1 disabled:opacity-30">
                      ↓
                    </button>
                    <button type="button" onClick={() => setPuntos((l) => l.filter((p) => p.clave !== punto.clave))} aria-label={`Quitar el punto ${i + 1}`} className="rounded-lg border border-naranja/40 px-2 py-1 text-naranja">
                      Quitar
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  <Campo id={`titulo-${punto.clave}`} etiqueta="Título del punto" error={erroresPuntos[punto.clave]}>
                    <input id={`titulo-${punto.clave}`} value={punto.titulo} onChange={(e) => cambiarPunto(punto.clave, (p) => ({ ...p, titulo: e.target.value }))} className={claseCampo} aria-invalid={Boolean(erroresPuntos[punto.clave])} />
                  </Campo>
                  <Campo id={`descripcion-${punto.clave}`} etiqueta="Descripción (opcional)">
                    <textarea id={`descripcion-${punto.clave}`} rows={2} value={punto.descripcion} onChange={(e) => cambiarPunto(punto.clave, (p) => ({ ...p, descripcion: e.target.value }))} className={claseCampo} />
                  </Campo>
                  <label className="flex items-center gap-2 font-medium">
                    <input type="checkbox" checked={punto.requiereVotacion} onChange={(e) => cambiarPunto(punto.clave, (p) => ({ ...p, requiereVotacion: e.target.checked }))} className="h-5 w-5 accent-verde" />
                    Se vota
                  </label>
                  {punto.requiereVotacion && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Campo id={`materia-${punto.clave}`} etiqueta="Materia">
                        <select id={`materia-${punto.clave}`} value={punto.materia} onChange={(e) => cambiarPunto(punto.clave, (p) => cambiarMateria(p, e.target.value as Materia))} className={claseCampo}>
                          {Object.entries(NOMBRE_MATERIA).map(([valor, nombre]) => (
                            <option key={valor} value={valor}>
                              {nombre}
                            </option>
                          ))}
                        </select>
                      </Campo>
                      <Campo id={`mayoria-${punto.clave}`} etiqueta="Mayoría necesaria" ayuda="La app la propone según la materia">
                        <select id={`mayoria-${punto.clave}`} value={punto.tipoMayoria} onChange={(e) => cambiarPunto(punto.clave, (p) => ({ ...p, tipoMayoria: e.target.value as TipoMayoria }))} className={claseCampo}>
                          <option value="simple">Simple (más síes que noes)</option>
                          <option value="cualificada">Cualificada (síes más de la mitad de presentes y representados)</option>
                        </select>
                      </Campo>
                    </div>
                  )}
                  {punto.requiereVotacion && (
                    <label className="flex items-start gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={!punto.votacionSecreta}
                        onChange={(e) => cambiarPunto(punto.clave, (p) => ({ ...p, votacionSecreta: !e.target.checked }))}
                        className="mt-0.5 h-5 w-5 accent-verde"
                      />
                      <span>
                        Votación nominal
                        <span className="block text-sm font-normal text-tinta/60">La opción de cada socio quedará registrada en el acta.</span>
                      </span>
                    </label>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <button type="button" onClick={() => setPuntos((l) => [...l, puntoVacio()])} className="mt-4 rounded-xl border-2 border-dashed border-verde/50 px-4 py-2 font-semibold text-verde hover:bg-verde/5">
            + Añadir punto
          </button>
        </fieldset>

        {validacion.avisos.length > 0 && (
          <div className="rounded-2xl bg-ambar/15 p-5" role="note">
            <p className="font-bold">Revisa antes de convocar</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {validacion.avisos.map((aviso) => (
                <li key={aviso}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}

        {mensaje && (
          <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`rounded-xl p-4 font-semibold ${mensaje.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}>
            {mensaje.texto}
          </p>
        )}

        {editable && (
          <button type="submit" disabled={guardando} className="rounded-xl bg-verde px-6 py-3 text-lg font-semibold text-white hover:bg-verde/90 disabled:opacity-50">
            {guardando ? 'Guardando…' : asambleaId ? 'Guardar cambios' : 'Crear asamblea'}
          </button>
        )}
      </form>
    </>
  )
}
