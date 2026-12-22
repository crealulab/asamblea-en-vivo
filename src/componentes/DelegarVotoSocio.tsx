import { useEffect, useState } from 'react'

import {
  busquedaValida,
  mensajeDelegacionMovil,
  textoAutorizacion,
  type Candidato,
  type MiDelegacion,
} from '../lib/delegacionMovil'
import { supabase } from '../lib/supabase'

interface Props {
  token: string
  titulo: string
  asociacion: string
  /** La asamblea aún no ha empezado: la delegación se puede anular desde aquí. */
  sePuedeAnular: boolean
  miDelegacion: MiDelegacion | null
  /** Tras delegar, anular o llegar a la sala, la página vuelve a leer el estado del socio. */
  alCambiar: () => Promise<void>
}

type Respuesta = { ok: boolean; error?: string; max?: number; resultados?: Candidato[]; representante?: string }

const claseBotonSecundario = 'w-full rounded-xl border-2 border-tinta/20 bg-white px-5 py-3 font-semibold hover:bg-tinta/5 disabled:opacity-50'

/**
 * Móvil del socio que no va a la asamblea: busca a quién le representa y autoriza la delegación.
 * La base de datos vuelve a comprobar todas las reglas (límite, nadie delega dos veces…).
 */
export default function DelegarVotoSocio({ token, titulo, asociacion, sePuedeAnular, miDelegacion, alCambiar }: Props) {
  const [texto, setTexto] = useState('')
  const [candidatos, setCandidatos] = useState<Candidato[] | null>(null)
  const [elegido, setElegido] = useState<Candidato | null>(null)
  const [autorizo, setAutorizo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [confirmarAnular, setConfirmarAnular] = useState(false)

  // Busca a los 300 ms de dejar de escribir (y solo con 3 caracteres o más).
  useEffect(() => {
    if (!busquedaValida(texto) || elegido) return
    let activo = true
    const espera = setTimeout(() => {
      void supabase.rpc('buscar_representante', { p_token: token, p_texto: texto.trim() }).then(({ data, error: errorRpc }) => {
        if (!activo) return
        const r = data as Respuesta | null
        if (errorRpc || !r) setError(mensajeDelegacionMovil(''))
        else if (!r.ok) setError(mensajeDelegacionMovil(r.error ?? ''))
        else {
          setError(null)
          setCandidatos(r.resultados ?? [])
        }
      })
    }, 300)
    return () => {
      activo = false
      clearTimeout(espera)
    }
  }, [texto, token, elegido])

  async function delegar() {
    if (!elegido || !autorizo) return
    setTrabajando(true)
    const { data, error: errorRpc } = await supabase.rpc('delegar_mi_voto', { p_token: token, p_representante: elegido.id })
    setTrabajando(false)
    const r = data as Respuesta | null
    if (errorRpc || !r) {
      setError(mensajeDelegacionMovil(''))
      return
    }
    if (!r.ok) {
      setError(mensajeDelegacionMovil(r.error ?? '', r.max))
      return
    }
    setError(null)
    await alCambiar()
  }

  async function anular() {
    if (!confirmarAnular) {
      setConfirmarAnular(true)
      return
    }
    setConfirmarAnular(false)
    setTrabajando(true)
    const { data, error: errorRpc } = await supabase.rpc('anular_mi_delegacion', { p_token: token })
    setTrabajando(false)
    const r = data as Respuesta | null
    if (errorRpc || !r || !r.ok) {
      setError(mensajeDelegacionMovil(r?.error ?? ''))
      return
    }
    setError(null)
    setElegido(null)
    setTexto('')
    setAutorizo(false)
    await alCambiar()
  }

  async function heLlegado() {
    setTrabajando(true)
    // Este móvil ya está vinculado al socio: no hace falta volver a escribir el código.
    const { data, error: errorRpc } = await supabase.rpc('registrar_asistencia', { p_token: token, p_codigo: '' })
    setTrabajando(false)
    const r = data as Respuesta | null
    if (errorRpc || !r || !r.ok) {
      setError('No se ha podido registrar tu llegada. Pide ayuda a la secretaría.')
      return
    }
    await alCambiar()
  }

  // Con menos de 3 caracteres no se enseñan resultados (aunque quede una búsqueda anterior en memoria).
  const visibles = busquedaValida(texto) ? candidatos : null

  const llegada = (
    <div className="mt-6 border-t border-tinta/10 pt-5">
      <p className="text-sm text-tinta/70">
        ¿Al final has podido venir? Regístrate en la sala y votarás tú{miDelegacion ? ': tu delegación se anula sola' : ''}.
      </p>
      <button type="button" onClick={() => void heLlegado()} disabled={trabajando} className={`mt-3 ${claseBotonSecundario}`}>
        Estoy en la sala: registrar mi asistencia
      </button>
    </div>
  )

  if (miDelegacion) {
    return (
      <section className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-tinta/10" aria-labelledby="titulo-mi-delegacion">
        <p className="text-sm font-semibold uppercase tracking-wide text-verde">Voto delegado</p>
        <h2 id="titulo-mi-delegacion" className="mt-1 text-xl font-extrabold">
          Te representa {miDelegacion.representante}
        </h2>
        <p className="mt-2 text-tinta/80">
          {miDelegacion.origen === 'movil' ? 'Lo autorizaste desde tu móvil' : 'La secretaría la registró con tu autorización por escrito'} el{' '}
          {new Date(miDelegacion.creada_en).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.{' '}
          {miDelegacion.representante_presente
            ? 'Ya está en la sala y vota también en tu nombre.'
            : 'Contará en cuanto llegue a la sala.'}
        </p>
        {error && (
          <p className="mt-3 font-semibold text-naranja" role="alert">
            {error}
          </p>
        )}
        {sePuedeAnular && miDelegacion.origen === 'movil' && (
          <button type="button" onClick={() => void anular()} disabled={trabajando} className={`mt-5 ${claseBotonSecundario} text-naranja`}>
            {confirmarAnular ? '¿Seguro? Pulsa otra vez para anularla' : 'Anular mi delegación'}
          </button>
        )}
        {llegada}
      </section>
    )
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-tinta/10" aria-labelledby="titulo-delegar">
      <h2 id="titulo-delegar" className="text-xl font-extrabold">
        Delegar mi voto
      </h2>
      <p className="mt-1 text-sm text-tinta/70">
        Elige al socio que irá a la asamblea y votará en tu nombre. Solo cuenta si llega a la sala, y si al final vas tú, votas tú.
      </p>

      {!elegido && (
        <>
          <label htmlFor="buscar-representante" className="mt-5 block font-bold">
            ¿Quién te representa?
          </label>
          <input
            id="buscar-representante"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            autoComplete="off"
            maxLength={60}
            placeholder="Nombre, apellido o número de socio"
            aria-describedby="ayuda-buscar"
            className="mt-2 w-full rounded-xl border-2 border-tinta/20 bg-white px-4 py-3 text-lg focus:border-verde focus:outline-none"
          />
          <p id="ayuda-buscar" className="mt-1 text-xs text-tinta/70">
            Escribe al menos 3 letras. Solo verás hasta 5 socios que coincidan.
          </p>
          {visibles && visibles.length === 0 && <p className="mt-3 text-tinta/70">No hay ningún socio con voto que coincida.</p>}
          {visibles && visibles.length > 0 && (
            <ul className="mt-3 space-y-2" aria-label="Socios que coinciden">
              {visibles.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setElegido(c)
                      setError(null)
                    }}
                    className="w-full rounded-xl bg-crema px-4 py-3 text-left font-semibold ring-1 ring-tinta/10 hover:ring-verde"
                  >
                    {c.nombre} <span className="font-normal text-tinta/70">· socio nº {c.numero}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {elegido && (
        <div className="mt-5">
          <p className="font-bold">Te representará {elegido.nombre}</p>
          <label className="mt-4 flex items-start gap-3 rounded-xl bg-crema p-4">
            <input type="checkbox" checked={autorizo} onChange={(e) => setAutorizo(e.target.checked)} className="mt-1 h-5 w-5 accent-verde" />
            <span>{textoAutorizacion(elegido.nombre, titulo, asociacion)}</span>
          </label>
          <button
            type="button"
            onClick={() => void delegar()}
            disabled={!autorizo || trabajando}
            className="mt-4 w-full rounded-xl bg-verde px-5 py-4 text-lg font-bold text-white disabled:opacity-50"
          >
            {trabajando ? 'Guardando…' : 'Delegar mi voto'}
          </button>
          <button
            type="button"
            onClick={() => {
              setElegido(null)
              setAutorizo(false)
            }}
            className="mt-3 w-full text-sm font-semibold text-verde underline"
          >
            Elegir a otra persona
          </button>
        </div>
      )}

      {error && (
        <p className="mt-3 font-semibold text-naranja" role="alert">
          {error}
        </p>
      )}
      {llegada}
    </section>
  )
}
