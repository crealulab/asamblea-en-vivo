import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'

import { leerCenso, type ResultadoCenso } from '../../lib/censo'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import { anonimizarSocio, estaAnonimizado, mensajeDerechos } from '../../lib/derechos'
import {
  compararConCenso,
  ordenarPorNumero,
  problemaSocio,
  resumenImportacion,
  type SocioGuardado,
  type VistaPreviaImportacion,
} from '../../lib/socios'
import { supabase } from '../../lib/supabase'

const claseCampo = 'mt-1 w-full rounded-xl border border-tinta/20 bg-white px-3 py-2'
const claseBoton = 'rounded-xl px-4 py-2 font-semibold disabled:opacity-50'

interface Formulario {
  numero_socio: string
  nombre: string
  apellidos: string
  email: string
  derecho_voto: boolean
}

const VACIO: Formulario = { numero_socio: '', nombre: '', apellidos: '', email: '', derecho_voto: true }

/**
 * Censo permanente de la asociación: altas, cambios, bajas e importación de un CSV que actualiza
 * (por número de socio) en lugar de sustituir. Cada asamblea toma una foto de este censo.
 */
export default function Socios() {
  const { asociacion } = useContextoAdmin()
  const [socios, setSocios] = useState<SocioGuardado[] | null>(null)
  const [verBajas, setVerBajas] = useState(false)
  const [filtro, setFiltro] = useState('')
  const [editando, setEditando] = useState<string | 'nuevo' | null>(null)
  const [formulario, setFormulario] = useState<Formulario>(VACIO)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [lectura, setLectura] = useState<ResultadoCenso | null>(null)
  const [vista, setVista] = useState<VistaPreviaImportacion | null>(null)
  const [darDeBaja, setDarDeBaja] = useState(false)

  const cargar = useCallback(async () => {
    const { data } = await supabase
      .from('socios')
      .select('id, numero_socio, nombre, apellidos, email, derecho_voto, activo')
      .eq('asociacion_id', asociacion.id)
      .returns<SocioGuardado[]>()
    setSocios(ordenarPorNumero(data ?? []))
  }, [asociacion.id])

  useEffect(() => {
    let activo = true
    void supabase
      .from('socios')
      .select('id, numero_socio, nombre, apellidos, email, derecho_voto, activo')
      .eq('asociacion_id', asociacion.id)
      .returns<SocioGuardado[]>()
      .then(({ data }) => {
        if (activo) setSocios(ordenarPorNumero(data ?? []))
      })
    return () => {
      activo = false
    }
  }, [asociacion.id])

  if (!socios) return <p role="status" className="text-tinta/70">Cargando…</p>

  const activos = socios.filter((s) => s.activo)
  const bajas = socios.filter((s) => !s.activo)
  const texto = filtro.trim().toLowerCase()
  const visibles = (verBajas ? bajas : activos).filter(
    (s) => !texto || `${s.numero_socio} ${s.nombre} ${s.apellidos} ${s.email ?? ''}`.toLowerCase().includes(texto),
  )

  function abrir(socio: SocioGuardado | null) {
    setMensaje(null)
    setConfirmando(null)
    if (socio) {
      setEditando(socio.id)
      setFormulario({ numero_socio: socio.numero_socio, nombre: socio.nombre, apellidos: socio.apellidos, email: socio.email ?? '', derecho_voto: socio.derecho_voto })
    } else {
      setEditando('nuevo')
      setFormulario(VACIO)
    }
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const otros = (socios ?? []).filter((s) => s.id !== editando).map((s) => s.numero_socio)
    const problema = problemaSocio(formulario, otros)
    if (problema) {
      setMensaje({ tipo: 'error', texto: problema })
      return
    }
    const fila = {
      numero_socio: formulario.numero_socio.trim(),
      nombre: formulario.nombre.trim(),
      apellidos: formulario.apellidos.trim(),
      email: formulario.email.trim().toLowerCase() || null,
      derecho_voto: formulario.derecho_voto,
    }
    setTrabajando(true)
    const { error } =
      editando === 'nuevo'
        ? await supabase.from('socios').insert({ ...fila, asociacion_id: asociacion.id, activo: true })
        : await supabase.from('socios').update(fila).eq('id', editando ?? '')
    setTrabajando(false)
    if (error) {
      setMensaje({ tipo: 'error', texto: 'No se ha podido guardar. Inténtalo otra vez.' })
      return
    }
    setMensaje({ tipo: 'ok', texto: editando === 'nuevo' ? `Alta de ${fila.nombre} ${fila.apellidos} guardada.` : 'Cambios guardados.' })
    setEditando(null)
    await cargar()
  }

  async function cambiarActivo(socio: SocioGuardado, activo: boolean) {
    const clave = `${activo ? 'alta' : 'baja'}-${socio.id}`
    if (confirmando !== clave) {
      setConfirmando(clave)
      return
    }
    setConfirmando(null)
    const { error } = await supabase.from('socios').update({ activo }).eq('id', socio.id)
    if (error) {
      setMensaje({ tipo: 'error', texto: 'No se ha podido guardar. Inténtalo otra vez.' })
      return
    }
    setMensaje({ tipo: 'ok', texto: activo ? `${socio.nombre} ${socio.apellidos} vuelve a estar de alta.` : `${socio.nombre} ${socio.apellidos} ha causado baja.` })
    await cargar()
  }

  async function anonimizar(socio: SocioGuardado) {
    const clave = `anonimizar-${socio.id}`
    if (confirmando !== clave) {
      setConfirmando(clave)
      return
    }
    setConfirmando(null)
    const r = await anonimizarSocio(socio.id)
    if (!r.ok) {
      setMensaje({ tipo: 'error', texto: mensajeDerechos(r.error) })
      return
    }
    setMensaje({ tipo: 'ok', texto: `Socio nº ${socio.numero_socio} anonimizado. Las actas definitivas no cambian.` })
    await cargar()
  }

  async function elegirArchivo(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!archivo) return
    const leido = leerCenso(await archivo.text())
    setLectura(leido)
    setDarDeBaja(false)
    setMensaje(null)
    setVista(leido.columnasFaltan.length === 0 && leido.errores.length === 0 ? compararConCenso(leido.socios, socios ?? []) : null)
  }

  async function aplicarImportacion() {
    if (!vista) return
    setTrabajando(true)
    const filas = [...vista.altas, ...vista.cambios.map((c) => c.nuevo)].map((s) => ({ ...s, asociacion_id: asociacion.id, activo: true }))
    if (filas.length > 0) {
      const { error } = await supabase.from('socios').upsert(filas, { onConflict: 'asociacion_id,numero_socio' })
      if (error) {
        setTrabajando(false)
        setMensaje({ tipo: 'error', texto: 'No se ha podido importar. No se ha cambiado nada; inténtalo otra vez.' })
        return
      }
    }
    if (darDeBaja && vista.noEstan.length > 0) {
      const { error } = await supabase.from('socios').update({ activo: false }).in('id', vista.noEstan.map((s) => s.id))
      if (error) {
        setTrabajando(false)
        setMensaje({ tipo: 'error', texto: 'Se han guardado las altas y los cambios, pero no las bajas. Inténtalo otra vez.' })
        await cargar()
        return
      }
    }
    setTrabajando(false)
    setMensaje({
      tipo: 'ok',
      texto: `Censo actualizado: ${vista.altas.length} altas, ${vista.cambios.length} cambios${darDeBaja ? `, ${vista.noEstan.length} bajas` : ''}.`,
    })
    setLectura(null)
    setVista(null)
    await cargar()
  }

  function descargarCsv() {
    const celda = (v: string) => (/[;"\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)
    const lineas = ['numero_socio;nombre;apellidos;email;derecho_voto']
    for (const s of activos) lineas.push([s.numero_socio, s.nombre, s.apellidos, s.email ?? '', s.derecho_voto ? 'si' : 'no'].map(celda).join(';'))
    const blob = new Blob([`\ufeff${lineas.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `censo-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const conVoto = activos.filter((s) => s.derecho_voto).length
  const sinEmail = activos.filter((s) => !s.email).length

  return (
    <>
      <h1 className="text-3xl font-extrabold">Socios</h1>
      <p className="mt-2 max-w-3xl text-tinta/80">
        El censo de la asociación, siempre al día: da de alta, cambia o da de baja a cualquier socio cuando haga falta. Cada
        asamblea toma una foto de este censo en <strong>Censo y códigos</strong>.
      </p>
      <p className="mt-3 text-tinta/80" aria-live="polite">
        <strong>{activos.length}</strong> socios de alta · {conVoto} con derecho a voto · {sinEmail} sin email · {bajas.length} de baja
      </p>

      {mensaje && (
        <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`mt-4 rounded-xl p-4 font-semibold ${mensaje.tipo === 'ok' ? 'bg-verde/10 text-verde' : 'bg-naranja/10 text-naranja'}`}>
          {mensaje.texto}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => abrir(null)} className={`${claseBoton} bg-verde text-white hover:bg-verde/90`}>
          Dar de alta a un socio
        </button>
        <label className={`${claseBoton} cursor-pointer border border-tinta/20 bg-white hover:bg-crema`}>
          Importar un CSV
          <input type="file" accept=".csv,text/csv" onChange={(e) => void elegirArchivo(e)} className="sr-only" />
        </label>
        <button type="button" onClick={descargarCsv} disabled={activos.length === 0} className={`${claseBoton} border border-tinta/20 bg-white hover:bg-crema`}>
          Descargar el censo (CSV)
        </button>
      </div>

      {lectura && (lectura.columnasFaltan.length > 0 || lectura.errores.length > 0) && (
        <section className="mt-6 rounded-2xl bg-naranja/10 p-6" role="alert">
          <h2 className="text-lg font-bold">El archivo tiene errores: no se ha cambiado nada</h2>
          {lectura.columnasFaltan.length > 0 && <p className="mt-2">Faltan las columnas: {lectura.columnasFaltan.join(', ')}.</p>}
          <ul className="mt-2 list-disc pl-5 text-sm">
            {lectura.errores.slice(0, 10).map((e) => (
              <li key={e.linea}>
                Línea {e.linea}: {e.mensajes.join(' ')}
              </li>
            ))}
          </ul>
        </section>
      )}

      {vista && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-vista">
          <h2 id="titulo-vista" className="text-xl font-bold">
            Vista previa de la importación
          </h2>
          <p className="mt-1 text-tinta/80">{resumenImportacion(vista)}. Aún no se ha guardado nada.</p>
          {vista.altas.length > 0 && (
            <details className="mt-3" open={vista.altas.length <= 10}>
              <summary className="cursor-pointer font-semibold">Altas ({vista.altas.length})</summary>
              <ul className="mt-1 list-disc pl-5 text-sm">
                {vista.altas.map((s) => (
                  <li key={s.numero_socio}>
                    Nº {s.numero_socio} · {s.nombre} {s.apellidos}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {vista.cambios.length > 0 && (
            <details className="mt-3" open={vista.cambios.length <= 10}>
              <summary className="cursor-pointer font-semibold">Cambios ({vista.cambios.length})</summary>
              <ul className="mt-1 list-disc pl-5 text-sm">
                {vista.cambios.map((c) => (
                  <li key={c.numero_socio}>
                    Nº {c.numero_socio} · {c.nombre}: {c.campos.join(', ')}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {vista.noEstan.length > 0 && (
            <div className="mt-4 rounded-xl bg-ambar/15 p-4">
              <p className="font-semibold">
                {vista.noEstan.length} {vista.noEstan.length === 1 ? 'socio de alta no aparece' : 'socios de alta no aparecen'} en el archivo:
              </p>
              <p className="mt-1 text-sm">{vista.noEstan.map((s) => `${s.nombre} ${s.apellidos} (nº ${s.numero_socio})`).join(', ')}</p>
              <label className="mt-3 flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={darDeBaja} onChange={(e) => setDarDeBaja(e.target.checked)} className="h-5 w-5 accent-verde" />
                Darles de baja también
              </label>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => void aplicarImportacion()} disabled={trabajando} className={`${claseBoton} bg-verde text-white hover:bg-verde/90`}>
              {trabajando ? 'Guardando…' : 'Aplicar los cambios'}
            </button>
            <button
              type="button"
              onClick={() => {
                setVista(null)
                setLectura(null)
              }}
              className={`${claseBoton} border border-tinta/20 bg-white hover:bg-crema`}
            >
              Cancelar
            </button>
          </div>
        </section>
      )}

      {editando && (
        <form onSubmit={(e) => void guardar(e)} noValidate className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-ficha">
          <h2 id="titulo-ficha" className="text-xl font-bold">
            {editando === 'nuevo' ? 'Alta de socio' : 'Editar socio'}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="font-semibold">
              Número de socio
              <input value={formulario.numero_socio} onChange={(e) => setFormulario({ ...formulario, numero_socio: e.target.value })} maxLength={20} className={claseCampo} />
            </label>
            <label className="font-semibold">
              Email (opcional, para la convocatoria)
              <input type="email" value={formulario.email} onChange={(e) => setFormulario({ ...formulario, email: e.target.value })} className={claseCampo} />
            </label>
            <label className="font-semibold">
              Nombre
              <input value={formulario.nombre} onChange={(e) => setFormulario({ ...formulario, nombre: e.target.value })} maxLength={80} className={claseCampo} />
            </label>
            <label className="font-semibold">
              Apellidos
              <input value={formulario.apellidos} onChange={(e) => setFormulario({ ...formulario, apellidos: e.target.value })} maxLength={120} className={claseCampo} />
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={formulario.derecho_voto} onChange={(e) => setFormulario({ ...formulario, derecho_voto: e.target.checked })} className="h-5 w-5 accent-verde" />
            Tiene derecho a voto
          </label>
          <p className="mt-3 text-xs text-tinta/70">
            Solo se guardan estos datos: nada de DNI, teléfono ni dirección.{' '}
            <Link to="/privacidad" className="font-semibold text-verde underline">
              Privacidad
            </Link>
          </p>
          <div className="mt-5 flex gap-3">
            <button type="submit" disabled={trabajando} className={`${claseBoton} bg-verde text-white hover:bg-verde/90`}>
              Guardar
            </button>
            <button type="button" onClick={() => setEditando(null)} className={`${claseBoton} border border-tinta/20 bg-white hover:bg-crema`}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-lista-socios">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-lista-socios" className="text-xl font-bold">
            {verBajas ? `Socios de baja (${bajas.length})` : `Socios de alta (${activos.length})`}
          </h2>
          <button type="button" onClick={() => setVerBajas(!verBajas)} className="text-sm font-semibold text-verde underline">
            {verBajas ? 'Ver los socios de alta' : `Ver los socios de baja (${bajas.length})`}
          </button>
        </div>
        <label className="mt-3 block">
          <span className="sr-only">Buscar socio</span>
          <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar por nombre, número o email" className={claseCampo} />
        </label>
        {visibles.length === 0 && <p className="mt-3 text-tinta/70">No hay ningún socio que mostrar.</p>}
        {visibles.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-tinta/15 text-tinta/70">
                <tr>
                  <th className="py-2 pr-3">Nº</th>
                  <th className="py-2 pr-3">Socio</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Voto</th>
                  <th className="py-2">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tinta/10">
                {visibles.map((s) => {
                  const anonimo = estaAnonimizado(s.nombre)
                  return (
                    <tr key={s.id}>
                      <td className="py-2 pr-3 tabular-nums">{s.numero_socio}</td>
                      <td className="py-2 pr-3">
                        {s.nombre} {s.apellidos}
                      </td>
                      <td className="py-2 pr-3">{s.email ?? <span className="text-tinta/70">Sin email</span>}</td>
                      <td className="py-2 pr-3">{s.derecho_voto ? 'Sí' : 'No'}</td>
                      <td className="flex flex-wrap justify-end gap-2 py-2">
                        {!anonimo && (
                          <button type="button" onClick={() => abrir(s)} className="rounded-lg border border-tinta/20 px-3 py-1 text-xs font-semibold hover:bg-crema">
                            Editar
                          </button>
                        )}
                        {s.activo ? (
                          <button type="button" onClick={() => void cambiarActivo(s, false)} className="rounded-lg border border-naranja/40 px-3 py-1 text-xs font-semibold text-naranja hover:bg-naranja/10">
                            {confirmando === `baja-${s.id}` ? '¿Seguro? Pulsa otra vez' : 'Dar de baja'}
                          </button>
                        ) : (
                          !anonimo && (
                            <>
                              <button type="button" onClick={() => void cambiarActivo(s, true)} className="rounded-lg border border-verde/40 px-3 py-1 text-xs font-semibold text-verde hover:bg-verde/10">
                                {confirmando === `alta-${s.id}` ? '¿Seguro? Pulsa otra vez' : 'Volver a dar de alta'}
                              </button>
                              <button type="button" onClick={() => void anonimizar(s)} className="rounded-lg border border-naranja/40 px-3 py-1 text-xs font-semibold text-naranja hover:bg-naranja/10">
                                {confirmando === `anonimizar-${s.id}` ? '¿Seguro? No se puede deshacer' : 'Anonimizar'}
                              </button>
                            </>
                          )
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {verBajas && (
          <p className="mt-4 text-xs text-tinta/70">
            Los socios de baja ya no entran en las asambleas nuevas, pero se conservan en las actas. «Anonimizar» borra su nombre y
            su email (derecho de supresión); las actas definitivas no cambian.
          </p>
        )}
      </section>
    </>
  )
}
