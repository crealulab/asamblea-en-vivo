import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import PaginaSimple, { claseBotonPrincipal, claseCampo } from '../componentes/PaginaSimple'
import { fechaLarga } from '../lib/asamblea'
import { supabase } from '../lib/supabase'
import { codigoValido, formatearCodigo, huellaActa, limpiarCodigo, type ResultadoVerificacion } from '../lib/verificacion'

const fechaHora = (t: string) => new Date(t).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Madrid' })

/**
 * Página pública para comprobar un acta: con el código del QR muestra que existe y sus datos básicos
 * (nunca el texto, que contiene nombres). Opcionalmente, se pega el texto y el navegador calcula su
 * huella SHA-256 para ver si coincide, sin enviarlo a ningún sitio.
 */
export default function Verificar() {
  const { codigo: codigoRuta } = useParams()
  const navegar = useNavigate()
  const [entrada, setEntrada] = useState(codigoRuta ?? '')
  // Resultado de la última consulta, con el código al que corresponde (así no hace falta vaciarlo al cambiar de código).
  const [consulta, setConsulta] = useState<{ codigo: string; resultado: ResultadoVerificacion } | null>(null)
  const [errorFormato, setErrorFormato] = useState(false)
  const [texto, setTexto] = useState('')
  const [coincide, setCoincide] = useState<boolean | null>(null)

  useEffect(() => {
    if (!codigoRuta) return
    let activo = true
    supabase.rpc('verificar_acta', { p_codigo: limpiarCodigo(codigoRuta) }).then(({ data, error }) => {
      if (activo) setConsulta({ codigo: codigoRuta, resultado: error || !data ? { ok: false, error: 'conexion' } : (data as ResultadoVerificacion) })
    })
    return () => {
      activo = false
    }
  }, [codigoRuta])

  const cargando = Boolean(codigoRuta) && consulta?.codigo !== codigoRuta
  const resultado: ResultadoVerificacion | null = errorFormato
    ? { ok: false, error: 'formato' }
    : codigoRuta && consulta?.codigo === codigoRuta
      ? consulta.resultado
      : null

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!codigoValido(entrada)) {
      setErrorFormato(true)
      return
    }
    setErrorFormato(false)
    setTexto('')
    setCoincide(null)
    navegar(`/verificar/${limpiarCodigo(entrada)}`)
  }

  async function comparar() {
    if (!resultado?.hash || !texto.trim()) return
    setCoincide((await huellaActa(texto)) === resultado.hash)
  }

  return (
    <PaginaSimple ancho="max-w-2xl">
      <p className="text-sm font-semibold uppercase tracking-wide text-verde">Verificación</p>
      <h1 className="mt-1 text-3xl font-extrabold">Comprobar un acta</h1>
      <p className="mt-2 text-tinta/70">
        Escribe el código que aparece al pie del acta, o escanea su QR. Esta página no muestra el texto del acta ni ningún dato
        personal.
      </p>

      <form onSubmit={buscar} noValidate className="mt-6 flex flex-wrap items-end gap-3">
        <label className="flex-1 font-semibold">
          Código de verificación
          <input
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            placeholder="ABCDE-FGHJK"
            autoCapitalize="characters"
            className={`${claseCampo} font-mono uppercase tracking-widest`}
          />
        </label>
        <button type="submit" className={`${claseBotonPrincipal} w-auto`}>
          Comprobar
        </button>
      </form>

      {cargando && (
        <p className="mt-6 text-tinta/70" role="status">
          Comprobando…
        </p>
      )}

      {!cargando && resultado && !resultado.ok && (
        <p className="mt-6 rounded-2xl bg-naranja/10 p-5 font-semibold text-naranja" role="alert">
          {resultado.error === 'formato'
            ? 'El código tiene 10 letras y números (sin 0, O, 1, I ni L).'
            : resultado.error === 'conexion'
              ? 'No se ha podido comprobar ahora. Revisa la conexión.'
              : 'No existe ningún acta definitiva con ese código. Revisa que esté bien escrito.'}
        </p>
      )}

      {!cargando && resultado?.ok && (
        <section className="mt-6 space-y-4" aria-live="polite">
          <div className={`rounded-2xl p-6 ${resultado.estado === 'vigente' ? 'bg-verde/10' : 'bg-ambar/15'}`}>
            <p className={`text-2xl font-extrabold ${resultado.estado === 'vigente' ? 'text-verde' : 'text-tinta'}`}>
              ✓ Acta auténtica{resultado.estado === 'rectificada' ? ', pero rectificada' : ''}
            </p>
            <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
              <dt className="font-semibold">Asociación</dt>
              <dd>{resultado.asociacion}</dd>
              <dt className="font-semibold">Asamblea</dt>
              <dd>
                {resultado.asamblea}
                {resultado.fecha_asamblea ? `, ${fechaLarga(resultado.fecha_asamblea)}` : ''}
              </dd>
              <dt className="font-semibold">Definitiva desde</dt>
              <dd>{resultado.definitiva_en ? fechaHora(resultado.definitiva_en) : '—'}</dd>
              <dt className="font-semibold">Código</dt>
              <dd className="font-mono">{formatearCodigo(codigoRuta ?? '')}</dd>
              <dt className="font-semibold">Huella SHA-256</dt>
              <dd className="break-all font-mono text-sm">{resultado.hash}</dd>
            </dl>
            {resultado.estado === 'rectificada' && resultado.rectificada_por && (
              <p className="mt-4">
                Esta acta se corrigió después con una rectificación. La versión vigente es la{' '}
                <Link to={`/verificar/${resultado.rectificada_por}`} className="font-semibold text-verde underline">
                  {formatearCodigo(resultado.rectificada_por)}
                </Link>
                .
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
            <h2 className="text-lg font-bold">¿El texto que tienes es el mismo? (opcional)</h2>
            <p className="mt-1 text-sm text-tinta/70">
              Pega aquí el texto completo del acta. Tu navegador calcula su huella y la compara: el texto no sale de tu ordenador.
            </p>
            <label htmlFor="texto-comparar" className="sr-only">
              Texto del acta
            </label>
            <textarea
              id="texto-comparar"
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value)
                setCoincide(null)
              }}
              rows={8}
              className="mt-3 w-full rounded-xl border border-tinta/20 bg-crema/40 p-3 font-mono text-sm"
            />
            <button type="button" onClick={() => void comparar()} disabled={!texto.trim()} className="mt-3 rounded-xl bg-tinta px-5 py-3 font-semibold text-crema disabled:opacity-50">
              Comparar huella
            </button>
            {coincide !== null && (
              <p className={`mt-3 rounded-xl p-4 font-bold ${coincide ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`} role="status">
                {coincide
                  ? '✓ Coincide: el texto es exactamente el del acta definitiva.'
                  : '✗ No coincide: el texto ha cambiado (o no está completo).'}
              </p>
            )}
          </div>
        </section>
      )}
    </PaginaSimple>
  )
}
