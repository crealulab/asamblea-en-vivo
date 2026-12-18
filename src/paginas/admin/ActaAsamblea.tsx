import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { QRCodeSVG } from 'qrcode.react'

import TextoActa from '../../componentes/TextoActa'
import { generarActa, leerDatosActa, quedanPendientes, textoRectificacion } from '../../lib/acta'
import { aplicarRedaccionIA, deliberacionesPendientes, iaDisponible, redactarDeliberacionesIA } from '../../lib/ia'
import { useAsambleaEnSala } from '../../lib/salaAsamblea'
import { supabase } from '../../lib/supabase'
import { formatearCodigo, urlVerificacion } from '../../lib/verificacion'

interface Acta {
  id: string
  contenido: string
  estado: 'borrador' | 'definitiva'
  rectifica_a: string | null
  creada_en: string
  actualizada_en: string
  hash_sha256: string | null
  codigo_verificacion: string | null
  definitiva_en: string | null
}

const fechaHoraLarga = (t: string) =>
  new Date(t).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Madrid' })

const boton = 'rounded-xl px-5 py-3 font-semibold disabled:opacity-50'

/**
 * Acta de la asamblea: borrador generado con los datos de la sesión, editor, PDF (imprimir → Guardar como PDF)
 * y paso a definitiva. Una definitiva no se puede cambiar: se corrige con una rectificación.
 */
export default function ActaAsamblea() {
  const { asambleaId = '' } = useParams()
  const { asamblea } = useAsambleaEnSala(asambleaId)
  const [actas, setActas] = useState<Acta[] | null>(null)
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [confirmar, setConfirmar] = useState<'regenerar' | 'definitiva' | 'rectificar' | null>(null)
  const [notasIA, setNotasIA] = useState<Record<number, string>>({})
  const [redactandoIA, setRedactandoIA] = useState(false)

  const cargar = useCallback(
    () =>
      supabase
        .from('actas')
        .select('id, contenido, estado, rectifica_a, creada_en, actualizada_en, hash_sha256, codigo_verificacion, definitiva_en')
        .eq('asamblea_id', asambleaId)
        .order('creada_en')
        .returns<Acta[]>()
        .then(({ data }) => {
          const lista = data ?? []
          setActas(lista)
          setTexto(lista.at(-1)?.contenido ?? '')
        }),
    [asambleaId],
  )

  useEffect(() => {
    void cargar()
  }, [cargar])

  if (asamblea === null) return <p>No se encuentra la asamblea.</p>
  if (!asamblea || !actas) return <p role="status" className="text-tinta/70">Cargando el acta…</p>

  const actual = actas.at(-1)
  const anteriores = actas.slice(0, -1)
  const cambiado = actual?.estado === 'borrador' && texto !== actual.contenido
  const pendientes = quedanPendientes(texto)
  const pendientesIA = deliberacionesPendientes(texto)

  async function crearBorrador() {
    setAviso(null)
    setTrabajando(true)
    const datos = await leerDatosActa(asambleaId)
    if (!datos) {
      setTrabajando(false)
      setAviso({ tipo: 'error', texto: 'No se han podido leer los datos de la asamblea.' })
      return
    }
    const { error } = await supabase.from('actas').insert({ asamblea_id: asambleaId, contenido: generarActa(datos) })
    if (!error) await supabase.from('registro_eventos').insert({ asamblea_id: asambleaId, tipo: 'acta_borrador_creado', detalle: {} })
    setTrabajando(false)
    if (error) setAviso({ tipo: 'error', texto: 'No se ha podido crear el borrador.' })
    await cargar()
  }

  async function guardar(): Promise<boolean> {
    if (!actual || actual.estado !== 'borrador') return false
    setTrabajando(true)
    const { error } = await supabase.from('actas').update({ contenido: texto }).eq('id', actual.id)
    setTrabajando(false)
    if (error) {
      setAviso({ tipo: 'error', texto: 'No se ha podido guardar el borrador.' })
      return false
    }
    setAviso({ tipo: 'ok', texto: 'Borrador guardado.' })
    await cargar()
    return true
  }

  async function regenerar() {
    if (confirmar !== 'regenerar') return setConfirmar('regenerar')
    setConfirmar(null)
    const datos = await leerDatosActa(asambleaId)
    if (datos) setTexto(generarActa(datos))
    setAviso({ tipo: 'ok', texto: 'Texto regenerado con los datos de la asamblea. Revísalo y pulsa Guardar.' })
  }

  async function hacerDefinitiva() {
    if (!actual) return
    if (pendientes > 0) {
      setAviso({ tipo: 'error', texto: `Quedan ${pendientes} partes «[Completa aquí…]» por rellenar antes de que sea definitiva.` })
      return
    }
    if (confirmar !== 'definitiva') return setConfirmar('definitiva')
    setConfirmar(null)
    if (cambiado && !(await guardar())) return
    const { data, error } = await supabase.rpc('marcar_acta_definitiva', { p_acta: actual.id })
    const respuesta = data as { ok: boolean; error?: string; codigo?: string } | null
    if (error || !respuesta?.ok) {
      setAviso({
        tipo: 'error',
        texto: respuesta?.error === 'acta_vacia' ? 'El acta está casi vacía.' : 'No se ha podido marcar como definitiva.',
      })
    } else {
      setAviso({
        tipo: 'ok',
        texto:
          'El acta es definitiva. Ya no se puede modificar; si hay que corregirla, crea una rectificación.' +
          (respuesta.codigo ? ` Su código de verificación es ${formatearCodigo(respuesta.codigo)}: va con un QR al pie del PDF.` : ''),
      })
    }
    await cargar()
  }

  async function rectificar() {
    if (!actual) return
    if (confirmar !== 'rectificar') return setConfirmar('rectificar')
    setConfirmar(null)
    const { error } = await supabase
      .from('actas')
      .insert({ asamblea_id: asambleaId, contenido: textoRectificacion(actual.contenido, fechaHoraLarga(actual.actualizada_en)), rectifica_a: actual.id })
    setAviso(error ? { tipo: 'error', texto: 'No se ha podido crear la rectificación.' } : { tipo: 'ok', texto: 'Rectificación creada como borrador.' })
    await cargar()
  }

  async function redactarConIA() {
    // Solo los puntos con la deliberación aún pendiente y con notas escritas para ese punto.
    const puntos = deliberacionesPendientes(texto)
      .map((p) => ({ ...p, notas: (notasIA[p.numero] ?? '').trim() }))
      .filter((p) => p.notas)
    if (puntos.length === 0) {
      setAviso({ tipo: 'error', texto: 'Escribe primero las notas de al menos un punto. No incluyas nombres ni datos personales.' })
      return
    }
    setAviso(null)
    setRedactandoIA(true)
    const respuesta = await redactarDeliberacionesIA(
      asambleaId,
      puntos.map((p) => ({ titulo: p.titulo.slice(0, 300), notas: p.notas })),
    )
    setRedactandoIA(false)
    if (!respuesta.ok || !respuesta.textos) {
      setAviso({ tipo: 'error', texto: respuesta.error ?? 'No se ha podido redactar con IA.' })
      return
    }
    const textos = respuesta.textos
    setTexto((actual) => aplicarRedaccionIA(actual, puntos.map((p, i) => ({ numero: p.numero, texto: textos[i] ?? '' }))))
    setNotasIA({})
    setAviso({ tipo: 'ok', texto: 'Deliberaciones redactadas con IA. Revisa y corrige antes de guardar.' })
  }

  return (
    <>
      <div className="print:hidden">
        <Link to={`/admin/asambleas/${asambleaId}/sala`} className="text-sm font-semibold text-verde hover:underline">
          ← Sala de {asamblea.titulo}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold">Acta</h1>
          {actual && (
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ${actual.estado === 'definitiva' ? 'bg-verde/15 text-verde' : 'bg-ambar/20'}`}>
              {actual.estado === 'definitiva' ? 'Definitiva' : actual.rectifica_a ? 'Rectificación en borrador' : 'Borrador'}
            </span>
          )}
        </div>

        {aviso && (
          <p role={aviso.tipo === 'ok' ? 'status' : 'alert'} className={`mt-4 rounded-xl p-4 font-semibold ${aviso.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}>
            {aviso.texto}
          </p>
        )}

        {asamblea.estado !== 'finalizada' && (
          <p className="mt-6 rounded-xl bg-ambar/15 p-4">
            El acta se redacta cuando la asamblea ha finalizado. Finalízala desde la{' '}
            <Link to={`/admin/asambleas/${asambleaId}/sala`} className="font-semibold text-verde underline">
              sala
            </Link>
            .
          </p>
        )}

        {asamblea.estado === 'finalizada' && !actual && (
          <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10">
            <p>
              La app prepara un borrador con los datos de la sesión: convocatoria, asistentes y representados, quórum, orden del
              día y resultado de cada votación (solo totales en las secretas). Después lo completas y lo revisas.
            </p>
            <button type="button" disabled={trabajando} onClick={() => void crearBorrador()} className={`${boton} mt-4 bg-verde text-white hover:bg-verde/90`}>
              Generar el borrador del acta
            </button>
          </section>
        )}

        {actual?.estado === 'borrador' && (
          <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-editor">
            <h2 id="titulo-editor" className="text-xl font-bold">
              Editar el borrador
            </h2>
            <p className="mt-1 text-sm text-tinta/70">
              Formato sencillo: «## » para un título, «- » para una lista y **dos asteriscos** para negrita. Las partes «[Completa
              aquí…]» van resaltadas en la vista previa.
            </p>
            <label htmlFor="texto-acta" className="sr-only">
              Texto del acta
            </label>
            <textarea
              id="texto-acta"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={22}
              className="mt-3 w-full rounded-xl border border-tinta/20 bg-crema/40 p-3 font-mono text-sm"
            />
            <p className="mt-2 text-sm text-tinta/70" aria-live="polite">
              {cambiado ? 'Hay cambios sin guardar.' : 'Todo guardado.'}{' '}
              {pendientes > 0 ? `Quedan ${pendientes} partes por completar.` : 'No queda nada por completar.'}
            </p>
            {iaDisponible() && (
              <section className="mt-4 rounded-xl border border-verde/20 bg-crema/50 p-4" aria-labelledby="titulo-ia">
                <h3 id="titulo-ia" className="font-bold">Redactar deliberaciones con IA (opcional)</h3>
                <p className="mt-1 text-sm text-tinta/70">
                  Resume lo ocurrido en las deliberaciones. No incluyas nombres, datos personales ni información secreta.
                  Solo se envían al proveedor los títulos de los puntos pendientes y estas notas. Los puntos sin notas no se envían.
                </p>
                {pendientesIA.length === 0 ? (
                  <p className="mt-3 text-sm font-medium">Todas las deliberaciones están escritas.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {pendientesIA.map((p) => (
                      <div key={p.numero}>
                        <label htmlFor={`notas-ia-${p.numero}`} className="block text-sm font-semibold">
                          Notas del punto {p.numero}. {p.titulo}
                        </label>
                        <textarea
                          id={`notas-ia-${p.numero}`}
                          value={notasIA[p.numero] ?? ''}
                          onChange={(e) => setNotasIA((n) => ({ ...n, [p.numero]: e.target.value }))}
                          rows={2}
                          maxLength={1000}
                          placeholder="Por ejemplo: se explicó el presupuesto y se aclaró la partida de mantenimiento."
                          className="mt-1 w-full rounded-xl border border-tinta/20 bg-white p-3 text-sm"
                        />
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  disabled={redactandoIA || trabajando || pendientesIA.length === 0}
                  onClick={() => void redactarConIA()}
                  className={`${boton} mt-3 border border-verde text-verde hover:bg-verde/5`}
                >
                  {redactandoIA ? 'Redactando…' : 'Completar deliberaciones con IA'}
                </button>
              </section>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" disabled={!cambiado || trabajando} onClick={() => void guardar()} className={`${boton} bg-verde text-white hover:bg-verde/90`}>
                Guardar
              </button>
              {!actual.rectifica_a && (
                <button type="button" disabled={trabajando} onClick={() => void regenerar()} className={`${boton} border border-tinta/20 hover:bg-crema`}>
                  {confirmar === 'regenerar' ? 'Se perderán tus cambios. ¿Seguro?' : 'Volver a generar con los datos'}
                </button>
              )}
              <button type="button" disabled={trabajando} onClick={() => void hacerDefinitiva()} className={`${boton} bg-tinta text-crema hover:bg-tinta/90`}>
                {confirmar === 'definitiva' ? 'No se podrá cambiar. Pulsa otra vez' : 'Marcar como definitiva'}
              </button>
            </div>
          </section>
        )}

        {actual && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => window.print()} className={`${boton} bg-verde text-white hover:bg-verde/90`}>
              Descargar PDF
            </button>
            <p className="text-sm text-tinta/70">En la ventana de impresión, elige «Guardar como PDF».</p>
            {actual.estado === 'definitiva' && (
              <button type="button" onClick={() => void rectificar()} className={`${boton} ml-auto border border-naranja/40 text-naranja hover:bg-naranja/10`}>
                {confirmar === 'rectificar' ? '¿Crear rectificación? Pulsa otra vez' : 'Crear una rectificación'}
              </button>
            )}
          </div>
        )}
      </div>

      {actual && (
        <article className="mt-6 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-tinta/10 print:mt-0 print:rounded-none print:p-0 print:shadow-none print:ring-0" aria-label="Vista previa del acta">
          {actual.estado === 'borrador' && (
            <p className="mb-4 rounded-lg bg-ambar/20 px-3 py-1 text-center text-sm font-bold tracking-widest uppercase print:border print:border-tinta">
              BORRADOR, sin validez
            </p>
          )}
          <TextoActa markdown={texto} />
          {actual.estado === 'definitiva' && (
            <footer className="mt-10 flex items-center gap-5 border-t border-tinta/15 pt-5 break-inside-avoid">
              {actual.codigo_verificacion && (
                <QRCodeSVG
                  value={urlVerificacion(actual.codigo_verificacion)}
                  size={96}
                  level="M"
                  marginSize={0}
                  title="Código QR para verificar el acta"
                  className="shrink-0"
                />
              )}
              <div className="text-xs leading-relaxed text-tinta/70">
                <p>Acta definitiva desde el {fechaHoraLarga(actual.definitiva_en ?? actual.actualizada_en)}.</p>
                {actual.codigo_verificacion && actual.hash_sha256 && (
                  <>
                    <p>
                      Código de verificación: <strong className="font-mono text-tinta">{formatearCodigo(actual.codigo_verificacion)}</strong> ·
                      Huella SHA-256: <span className="font-mono">{actual.hash_sha256.slice(0, 16)}…</span>
                    </p>
                    <p>
                      Comprueba su autenticidad escaneando el QR o en{' '}
                      <span className="font-mono">{urlVerificacion(actual.codigo_verificacion).replace('https://', '')}</span>
                    </p>
                  </>
                )}
              </div>
            </footer>
          )}
          {actual.estado === 'borrador' && (
            <p className="mt-10 hidden border-t border-tinta/30 pt-3 text-center text-xs font-bold uppercase tracking-widest print:block">
              BORRADOR, sin validez
            </p>
          )}
        </article>
      )}

      {anteriores.length > 0 && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10 print:hidden">
          <h2 className="text-lg font-bold">Versiones anteriores (libro de actas)</h2>
          <ul className="mt-2 list-disc pl-6 text-sm">
            {anteriores.map((a) => (
              <li key={a.id}>
                {a.rectifica_a ? 'Rectificación' : 'Acta'} {a.estado} del {fechaHoraLarga(a.actualizada_en)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
