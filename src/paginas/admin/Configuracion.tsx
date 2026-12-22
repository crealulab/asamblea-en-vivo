import { useEffect, useState, type FormEvent } from 'react'

import ConfigDelegacionMovil from '../../componentes/ConfigDelegacionMovil'
import ConfigTurnoPalabra from '../../componentes/ConfigTurnoPalabra'
import ReiniciarDemo from '../../componentes/ReiniciarDemo'
import { claveReglasRevisadas } from '../../lib/alta'
import { filaAReglas, reglasAFila } from '../../lib/asociacion'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import { supabase } from '../../lib/supabase'
import { aplicarMarca, TEMAS_MARCA, validarArchivoLogo, type TemaMarca } from '../../lib/marca'
import {
  calcularQuorum,
  REGLAS_LO_1_2002,
  validarReglas,
  type CampoReglas,
  type ReglasAsociacion,
} from '../../reglas'

/** El formulario guarda texto (lo que escribe la persona) y lo convierte a número al validar. */
type Formulario = Record<CampoReglas, string>

function reglasAFormulario(r: ReglasAsociacion): Formulario {
  return {
    quorumPrimeraNumerador: String(r.quorumPrimera.numerador),
    quorumPrimeraDenominador: String(r.quorumPrimera.denominador),
    quorumSegundaMinimo: String(r.quorumSegundaMinimo),
    maxDelegaciones: String(r.maxDelegaciones),
    diasAntelacionConvocatoria: String(r.diasAntelacionConvocatoria),
    minutosEntreConvocatorias: String(r.minutosEntreConvocatorias),
  }
}

/** Una casilla vacía se convierte en NaN para que la validación la marque como error. */
function numero(texto: string): number {
  return texto.trim() === '' ? Number.NaN : Number(texto)
}

function formularioAReglas(f: Formulario): ReglasAsociacion {
  return {
    quorumPrimera: { numerador: numero(f.quorumPrimeraNumerador), denominador: numero(f.quorumPrimeraDenominador) },
    quorumSegundaMinimo: numero(f.quorumSegundaMinimo),
    maxDelegaciones: numero(f.maxDelegaciones),
    diasAntelacionConvocatoria: numero(f.diasAntelacionConvocatoria),
    minutosEntreConvocatorias: numero(f.minutosEntreConvocatorias),
  }
}

const claseCasilla =
  'w-24 rounded-xl border px-3 py-2 text-center text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-verde/40'

function Casilla({
  campo,
  etiqueta,
  valor,
  error,
  alCambiar,
}: {
  campo: CampoReglas
  etiqueta: string
  valor: string
  error?: string
  alCambiar: (campo: CampoReglas, valor: string) => void
}) {
  return (
    <input
      id={campo}
      aria-label={etiqueta}
      inputMode="numeric"
      value={valor}
      onChange={(e) => alCambiar(campo, e.target.value)}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${campo}-error` : undefined}
      className={`${claseCasilla} ${error ? 'border-naranja' : 'border-tinta/20 focus:border-verde'}`}
    />
  )
}

function MensajeError({ campo, error }: { campo: CampoReglas; error?: string }) {
  if (!error) return null
  return (
    <p id={`${campo}-error`} className="mt-2 text-sm font-medium text-naranja">
      {error}
    </p>
  )
}

/** Pantalla para cambiar las reglas de quórum, delegaciones y plazos de la asociación. */
export default function Configuracion() {
  const { asociacion, recargarAsociacion } = useContextoAdmin()
  const [formulario, setFormulario] = useState<Formulario>(() => reglasAFormulario(filaAReglas(asociacion)))
  const [censoConDerecho, setCensoConDerecho] = useState<number | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [intentado, setIntentado] = useState(false)
  const [temaIdentidad, setTemaIdentidad] = useState<TemaMarca>(
    (asociacion.tema as TemaMarca) || 'crealu',
  )
  const [archivoLogo, setArchivoLogo] = useState<File | null>(null)
  const [urlVistaPrevia, setUrlVistaPrevia] = useState<string | null>(null)
  const [errorLogo, setErrorLogo] = useState<string | null>(null)
  const [guardandoIdentidad, setGuardandoIdentidad] = useState(false)
  const [mensajeIdentidad, setMensajeIdentidad] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  // Cuántos socios activos tienen derecho a voto, para el ejemplo de cálculo.
  useEffect(() => {
    supabase
      .from('socios')
      .select('id', { count: 'exact', head: true })
      .eq('asociacion_id', asociacion.id)
      .eq('activo', true)
      .eq('derecho_voto', true)
      .then(({ count }) => setCensoConDerecho(count ?? null))
  }, [asociacion.id])

  // Abrir esta pantalla cuenta como «reglas revisadas» en los primeros pasos (las de la ley ya son válidas).
  useEffect(() => {
    localStorage.setItem(claveReglasRevisadas(asociacion.id), 'si')
  }, [asociacion.id])

  useEffect(() => {
    return () => {
      if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia)
    }
  }, [urlVistaPrevia])

  const reglas = formularioAReglas(formulario)
  const validacion = validarReglas(reglas)
  // Los errores se enseñan al pulsar Guardar o en cuanto una casilla se corrige, no mientras se escribe por primera vez.
  const errores = intentado ? validacion.errores : {}

  function cambiar(campo: CampoReglas, valor: string) {
    setFormulario((anterior) => ({ ...anterior, [campo]: valor }))
    setMensaje(null)
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setIntentado(true)
    setMensaje(null)
    if (!validacion.valido) return

    setGuardando(true)
    // .select() devuelve la fila actualizada: si RLS no deja actualizar, vuelve vacío en lugar de dar error.
    const { data, error } = await supabase
      .from('asociaciones')
      .update(reglasAFila(reglas))
      .eq('id', asociacion.id)
      .select('id')
    setGuardando(false)

    if (error || !data || data.length === 0) {
      setMensaje({ tipo: 'error', texto: 'No se han podido guardar los cambios. Comprueba la conexión e inténtalo otra vez.' })
      return
    }
    await recargarAsociacion()
    setIntentado(false)
    setMensaje({ tipo: 'ok', texto: 'Reglas guardadas.' })
  }

  const ejemplo =
    validacion.valido && censoConDerecho !== null && censoConDerecho > 0
      ? calcularQuorum({ censoConDerecho, presentes: 0, representados: 0, convocatoria: 'primera', reglas })
      : null

  const sinCambios = JSON.stringify(reglas) === JSON.stringify(filaAReglas(asociacion))

  function elegirLogo(archivo: File | undefined) {
    setMensajeIdentidad(null)
    if (!archivo) return
    const error = validarArchivoLogo(archivo.name, archivo.size, archivo.type)
    if (error) {
      setArchivoLogo(null)
      if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia)
      setUrlVistaPrevia(null)
      setErrorLogo(error)
      return
    }
    setErrorLogo(null)
    setArchivoLogo(archivo)
    if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia)
    setUrlVistaPrevia(URL.createObjectURL(archivo))
  }

  async function guardarIdentidad(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setMensajeIdentidad(null)
    setGuardandoIdentidad(true)

    let logoUrl = asociacion.logo_url
    if (archivoLogo) {
      const extensionOriginal = archivoLogo.name.toLowerCase().split('.').pop() ?? 'png'
      const extension = extensionOriginal === 'jpeg' ? 'jpg' : extensionOriginal
      const ruta = `${asociacion.id}/logo-${Date.now()}.${extension}`
      const { error } = await supabase.storage
        .from('logos')
        .upload(ruta, archivoLogo, { contentType: archivoLogo.type, upsert: true })
      if (error) {
        setGuardandoIdentidad(false)
        setMensajeIdentidad({ tipo: 'error', texto: 'No se ha podido subir el logo. Comprueba tus permisos e inténtalo otra vez.' })
        return
      }
      logoUrl = supabase.storage.from('logos').getPublicUrl(ruta).data.publicUrl
    }

    const { data, error } = await supabase
      .from('asociaciones')
      .update({ tema: temaIdentidad, logo_url: logoUrl })
      .eq('id', asociacion.id)
      .select('id')
    setGuardandoIdentidad(false)

    if (error || !data || data.length === 0) {
      setMensajeIdentidad({ tipo: 'error', texto: 'No se han podido guardar la identidad. Comprueba tus permisos e inténtalo otra vez.' })
      return
    }

    aplicarMarca(temaIdentidad)
    await recargarAsociacion()
    setArchivoLogo(null)
    if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia)
    setUrlVistaPrevia(null)
    setMensajeIdentidad({ tipo: 'ok', texto: 'Identidad guardada.' })
  }

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-wide text-verde">Configuración</p>
      <h1 className="mt-1 text-3xl font-extrabold">Reglas de la asociación</h1>
      <p className="mt-2 max-w-2xl text-tinta/80">
        Por defecto se aplican las reglas de la Ley Orgánica 1/2002 (art. 12). Cámbialas solo si los estatutos de{' '}
        {asociacion.nombre} dicen otra cosa.
      </p>

      <form onSubmit={guardarIdentidad} noValidate className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
        <p className="text-sm font-semibold uppercase tracking-wide text-verde">Marca</p>
        <h2 className="mt-1 text-xl font-bold">Identidad</h2>
        <p className="mt-1 text-sm text-tinta/70">Elige una paleta y, si quieres, añade el logo de {asociacion.nombre}.</p>

        <fieldset className="mt-5">
          <legend className="font-semibold">Tema</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {TEMAS_MARCA.map((tema) => (
              <label
                key={tema.id}
                className={`cursor-pointer rounded-xl border p-3 transition focus-within:outline-3 focus-within:outline-verde ${
                  temaIdentidad === tema.id
                    ? 'border-verde ring-2 ring-verde/30'
                    : 'border-tinta/15 hover:border-tinta/30'
                }`}
              >
                <input
                  type="radio"
                  name="tema"
                  value={tema.id}
                  checked={temaIdentidad === tema.id}
                  onChange={() => {
                    setTemaIdentidad(tema.id)
                    aplicarMarca(tema.id)
                    setMensajeIdentidad(null)
                  }}
                  className="sr-only"
                />
                <span className="flex items-center gap-2">
                  <span className="flex overflow-hidden rounded-full border border-tinta/10" aria-hidden="true">
                    {[tema.colores.verde, tema.colores.naranja, tema.colores.ambar].map((color) => (
                      <span key={color} className="h-5 w-5" style={{ backgroundColor: color }} />
                    ))}
                  </span>
                  <span className="font-bold">{tema.nombre}</span>
                </span>
                <span className="mt-2 block text-xs text-tinta/70">{tema.descripcion}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-6 grid gap-5 md:grid-cols-[1fr_180px] md:items-end">
          <div>
            <label htmlFor="logo" className="font-semibold">Logo</label>
            <p className="mt-1 text-sm text-tinta/70">PNG, JPG o WebP. Máximo 2 MB. Los SVG no están permitidos.</p>
            <input
              id="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(evento) => elegirLogo(evento.target.files?.[0])}
              aria-invalid={Boolean(errorLogo)}
              aria-describedby={errorLogo ? 'logo-error' : 'logo-ayuda'}
              className="mt-3 block w-full min-w-0 rounded-xl border border-tinta/20 bg-white text-sm file:mr-3 file:max-w-44 file:truncate file:rounded-l-xl file:border-0 file:bg-tinta file:px-3 file:py-2 file:font-semibold file:text-crema"
            />
            {archivoLogo && <p className="mt-2 truncate text-sm text-tinta/70">Seleccionado: {archivoLogo.name}</p>}
            {errorLogo && <p id="logo-error" className="mt-2 text-sm font-medium text-naranja" role="alert">{errorLogo}</p>}
          </div>
          <div className="min-w-0 rounded-xl border border-tinta/10 bg-crema p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-tinta/70">Vista previa</p>
            <div className="fondo-oscuro flex h-20 items-center justify-center rounded-lg bg-tinta px-3 text-crema">
              {urlVistaPrevia || asociacion.logo_url ? (
                <img
                  src={urlVistaPrevia || asociacion.logo_url || undefined}
                  alt={`Logo de ${asociacion.nombre}`}
                  className="max-h-16 max-w-full rounded-md object-contain"
                />
              ) : (
                <span className="text-center text-sm font-semibold text-crema">Sin logo propio</span>
              )}
            </div>
          </div>
        </div>

        {mensajeIdentidad && (
          <p
            role={mensajeIdentidad.tipo === 'ok' ? 'status' : 'alert'}
            className={`mt-5 rounded-xl p-4 font-semibold ${mensajeIdentidad.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}
          >
            {mensajeIdentidad.texto}
          </p>
        )}

        <div className="mt-5">
          <button
            type="submit"
            disabled={guardandoIdentidad}
            className="rounded-xl bg-verde px-5 py-2.5 font-semibold text-white hover:bg-verde/90 disabled:opacity-50"
          >
            {guardandoIdentidad ? 'Guardando…' : 'Guardar identidad'}
          </button>
        </div>
      </form>

      <form onSubmit={guardar} noValidate className="mt-8 space-y-6">
        <fieldset className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <legend className="sr-only">Quórum</legend>
          <h2 className="text-xl font-bold">Quórum</h2>

          <div className="mt-5">
            <p className="font-semibold">Primera convocatoria</p>
            <p className="text-sm text-tinta/70">Parte del censo con derecho a voto que debe estar presente o representada.</p>
            <div className="mt-3 flex items-center gap-3">
              <Casilla
                campo="quorumPrimeraNumerador"
                etiqueta="Quórum en primera convocatoria: parte"
                valor={formulario.quorumPrimeraNumerador}
                error={errores.quorumPrimeraNumerador}
                alCambiar={cambiar}
              />
              <span className="text-2xl text-tinta/70" aria-hidden="true">/</span>
              <Casilla
                campo="quorumPrimeraDenominador"
                etiqueta="Quórum en primera convocatoria: total"
                valor={formulario.quorumPrimeraDenominador}
                error={errores.quorumPrimeraDenominador}
                alCambiar={cambiar}
              />
              <span className="text-tinta/70">del censo</span>
            </div>
            <MensajeError campo="quorumPrimeraNumerador" error={errores.quorumPrimeraNumerador} />
            <MensajeError campo="quorumPrimeraDenominador" error={errores.quorumPrimeraDenominador} />
            {ejemplo && (
              <p className="mt-3 rounded-xl bg-verde/10 p-3 text-sm" role="status">
                Con los {censoConDerecho} socios que tienen derecho a voto, harían falta{' '}
                <strong>{ejemplo.necesarios} personas</strong> presentes o representadas.
              </p>
            )}
          </div>

          <div className="mt-6">
            <label htmlFor="quorumSegundaMinimo" className="font-semibold">
              Segunda convocatoria
            </label>
            <p className="text-sm text-tinta/70">La ley dice «cualquier número». Pon el mínimo de personas para empezar.</p>
            <div className="mt-3 flex items-center gap-3">
              <Casilla
                campo="quorumSegundaMinimo"
                etiqueta="Mínimo de personas en segunda convocatoria"
                valor={formulario.quorumSegundaMinimo}
                error={errores.quorumSegundaMinimo}
                alCambiar={cambiar}
              />
              <span className="text-tinta/70">personas como mínimo</span>
            </div>
            <MensajeError campo="quorumSegundaMinimo" error={errores.quorumSegundaMinimo} />
          </div>
        </fieldset>

        <fieldset className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <legend className="sr-only">Delegaciones</legend>
          <h2 className="text-xl font-bold">Voto delegado</h2>
          <p className="mt-1 text-sm text-tinta/70">Cuántos socios puede representar, como máximo, una misma persona. 0 = no se permite delegar.</p>
          <div className="mt-3 flex items-center gap-3">
            <Casilla
              campo="maxDelegaciones"
              etiqueta="Máximo de delegaciones por persona"
              valor={formulario.maxDelegaciones}
              error={errores.maxDelegaciones}
              alCambiar={cambiar}
            />
            <span className="text-tinta/70">representados por persona</span>
          </div>
          <MensajeError campo="maxDelegaciones" error={errores.maxDelegaciones} />
        </fieldset>

        <fieldset className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
          <legend className="sr-only">Plazos</legend>
          <h2 className="text-xl font-bold">Plazos</h2>
          <div className="mt-4">
            <p className="font-semibold">Antelación de la convocatoria</p>
            <div className="mt-2 flex items-center gap-3">
              <Casilla
                campo="diasAntelacionConvocatoria"
                etiqueta="Días de antelación de la convocatoria"
                valor={formulario.diasAntelacionConvocatoria}
                error={errores.diasAntelacionConvocatoria}
                alCambiar={cambiar}
              />
              <span className="text-tinta/70">días antes de la reunión</span>
            </div>
            <MensajeError campo="diasAntelacionConvocatoria" error={errores.diasAntelacionConvocatoria} />
          </div>
          <div className="mt-6">
            <p className="font-semibold">Entre la primera y la segunda convocatoria</p>
            <div className="mt-2 flex items-center gap-3">
              <Casilla
                campo="minutosEntreConvocatorias"
                etiqueta="Minutos entre la primera y la segunda convocatoria"
                valor={formulario.minutosEntreConvocatorias}
                error={errores.minutosEntreConvocatorias}
                alCambiar={cambiar}
              />
              <span className="text-tinta/70">minutos</span>
            </div>
            <MensajeError campo="minutosEntreConvocatorias" error={errores.minutosEntreConvocatorias} />
          </div>
        </fieldset>

        {validacion.avisos.length > 0 && (
          <div className="rounded-2xl bg-ambar/15 p-5" role="note">
            <p className="font-bold">Revisa los estatutos</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {validacion.avisos.map((aviso) => (
                <li key={aviso}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}

        {mensaje && (
          <p
            role={mensaje.tipo === 'ok' ? 'status' : 'alert'}
            className={`rounded-xl p-4 font-semibold ${mensaje.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}
          >
            {mensaje.texto}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={guardando || sinCambios}
            className="rounded-xl bg-verde px-6 py-3 text-lg font-semibold text-white hover:bg-verde/90 disabled:opacity-50"
          >
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
          <button
            type="button"
            onClick={() => {
              setFormulario(reglasAFormulario(REGLAS_LO_1_2002))
              setMensaje(null)
            }}
            className="rounded-xl border border-tinta/20 px-6 py-3 font-semibold hover:bg-white"
          >
            Volver a los valores de la ley
          </button>
        </div>
      </form>

      <ConfigDelegacionMovil />
      <ConfigTurnoPalabra />
      <ReiniciarDemo />
    </>
  )
}
