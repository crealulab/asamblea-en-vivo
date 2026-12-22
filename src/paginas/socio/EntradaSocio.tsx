import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'

import DelegarVotoSocio from '../../componentes/DelegarVotoSocio'
import Logo from '../../componentes/Logo'
import TurnoSocio from '../../componentes/TurnoSocio'
import VotacionSocio from '../../componentes/VotacionSocio'
import { fechaLarga, horaCorta } from '../../lib/asamblea'
import { mensajeDelegacionMovil, type MiDelegacion } from '../../lib/delegacionMovil'
import { mensajeRegistro, problemaCodigo, type InfoAsamblea, type RespuestaRegistro } from '../../lib/entrada'
import { useSesion } from '../../lib/sesion'
import { supabase } from '../../lib/supabase'
import { aplicarMarca } from '../../lib/marca'
import { nombreCanal } from '../../lib/canal'

interface Registro {
  nombre: string
  derecho_voto: boolean
  /** Nombres de los socios a los que representa (delegaciones registradas por la secretaría). */
  representa?: string[]
  /** false si este móvil se identificó solo para delegar (el socio no está en la sala). */
  presente?: boolean
  /** En quién ha delegado este socio, si lo ha hecho. */
  mi_delegacion?: MiDelegacion | null
}

/** Lee del servidor el registro de este móvil (null si aún no se ha registrado). */
function leerMiAsistencia(token: string) {
  return supabase.rpc('mi_asistencia', { p_token: token }).then(({ data }) => (data as Registro | null) ?? null)
}

/**
 * Pantalla del móvil del socio (se abre al escanear el QR de la sala).
 * El socio escribe el código de su tarjeta; el móvil abre una sesión anónima y queda vinculado a su plaza.
 */
export default function EntradaSocio() {
  const { token = '' } = useParams()
  const { cargando, sesion, salir } = useSesion()
  const [info, setInfo] = useState<InfoAsamblea | null | undefined>(undefined)
  const [registro, setRegistro] = useState<Registro | null>(null)
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  /** asistir: estoy en la sala · delegar: no puedo ir y quiero delegar mi voto. */
  const [modo, setModo] = useState<'asistir' | 'delegar'>('asistir')

  const otraCuenta = sesion !== null && !sesion.user.is_anonymous
  const sesionAnonima = sesion !== null && sesion.user.is_anonymous === true

  // Datos públicos de la asamblea (funciona sin sesión).
  useEffect(() => {
    supabase
      .rpc('info_asamblea_por_token', { p_token: token })
      .maybeSingle<InfoAsamblea>()
      .then(({ data }) => setInfo(data ?? null))
  }, [token])

  useEffect(() => {
    if (info) aplicarMarca(info.tema)
  }, [info])

  // Si este móvil ya se registró antes, no se vuelve a pedir el código.
  // Y si la secretaría registra o anula una delegación suya, se entera al momento (Realtime).
  useEffect(() => {
    if (!sesionAnonima) return
    let activo = true
    const refrescar = () =>
      leerMiAsistencia(token).then((datos) => {
        if (activo && datos) setRegistro(datos)
      })
    refrescar()
    const canal = supabase
      .channel(nombreCanal(`mis-delegaciones-${token}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delegaciones' }, () => {
        void refrescar()
      })
      .subscribe()
    return () => {
      activo = false
      void supabase.removeChannel(canal)
    }
  }, [token, sesionAnonima])

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    const problema = problemaCodigo(codigo)
    setError(problema)
    if (problema) return
    setEnviando(true)

    if (!sesionAnonima) {
      const { error: errorSesion } = await supabase.auth.signInAnonymously()
      if (errorSesion) {
        setEnviando(false)
        setError(
          errorSesion.message.toLowerCase().includes('anonymous')
            ? 'El acceso de socios no está activado todavía. Avisa a la secretaría.'
            : 'No hay conexión con el servidor. Revisa internet y vuelve a probar.',
        )
        return
      }
    }

    if (modo === 'delegar') {
      const { data, error: errorRpc } = await supabase.rpc('identificar_para_delegar', { p_token: token, p_codigo: codigo })
      setEnviando(false)
      const r = data as { ok: boolean; error?: string; quedan?: number; hasta?: string } | null
      if (errorRpc || !r) {
        setError('No hay conexión con el servidor. Revisa internet y vuelve a probar.')
        return
      }
      if (!r.ok) {
        const deEntrada = ['codigo_incorrecto', 'demasiados_intentos', 'enlace_no_valido', 'sin_sesion'].includes(r.error ?? '')
        setError(deEntrada ? mensajeRegistro(r as Extract<RespuestaRegistro, { ok: false }>) : mensajeDelegacionMovil(r.error ?? ''))
        return
      }
      await refrescarRegistro()
      return
    }

    const { data, error: errorRpc } = await supabase.rpc('registrar_asistencia', { p_token: token, p_codigo: codigo })
    setEnviando(false)
    if (errorRpc || !data) {
      setError('No hay conexión con el servidor. Revisa internet y vuelve a probar.')
      return
    }
    const respuesta = data as RespuestaRegistro
    if (!respuesta.ok) {
      setError(mensajeRegistro(respuesta))
      return
    }
    setRegistro({ nombre: respuesta.nombre, derecho_voto: respuesta.derecho_voto })
    await refrescarRegistro()
  }

  async function refrescarRegistro() {
    const completo = await leerMiAsistencia(token)
    if (completo) setRegistro(completo)
  }

  const enSala = registro !== null && registro.presente !== false

  return (
    <div className="min-h-dvh">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="fondo-oscuro bg-tinta px-4 py-4">
        <Logo claro logoUrl={info?.logo_url} nombre={info?.asociacion} />
      </header>
      <main id="contenido" tabIndex={-1} className="mx-auto max-w-md px-4 py-8">
        {(cargando || info === undefined) && (
          <p role="status" className="text-tinta/70">
            Cargando…
          </p>
        )}

        {info === null && (
          <>
            <h1 className="text-2xl font-extrabold">Enlace no válido</h1>
            <p className="mt-3 text-tinta/80">Este enlace no corresponde a ninguna asamblea. Vuelve a escanear el QR de la sala.</p>
          </>
        )}

        {info && !cargando && (
          <>
            <p className="text-sm font-semibold uppercase tracking-wide text-tinta/70">{info.asociacion}</p>
            <h1 className="mt-1 text-2xl font-extrabold">{info.titulo}</h1>
            <p className="mt-1 text-tinta/70">
              {fechaLarga(info.fecha)}, {horaCorta(info.hora_primera)} h{info.lugar ? ` · ${info.lugar}` : ''}
            </p>

            {otraCuenta && (
              <div className="mt-8 rounded-2xl bg-ambar/15 p-5" role="alert">
                <p className="font-semibold">En este navegador hay abierta una sesión de secretaría.</p>
                <p className="mt-2 text-sm text-tinta/80">
                  Para registrarte como socio, abre el enlace en otro navegador o en una ventana privada, o cierra la sesión.
                </p>
                <button type="button" onClick={() => void salir()} className="mt-4 rounded-xl bg-tinta px-4 py-2 font-semibold text-crema">
                  Cerrar la sesión de secretaría
                </button>
              </div>
            )}

            {!otraCuenta && registro && !enSala && (
              <>
                <div className="mt-8 rounded-2xl bg-tinta/5 p-6" role="status">
                  <p className="text-sm font-semibold uppercase tracking-wide text-tinta/70">No estás en la sala</p>
                  <p className="mt-2 text-2xl font-extrabold">Hola, {registro.nombre}</p>
                </div>
                <DelegarVotoSocio
                  token={token}
                  titulo={info.titulo}
                  asociacion={info.asociacion}
                  sePuedeAnular={info.estado === 'convocada'}
                  miDelegacion={registro.mi_delegacion ?? null}
                  alCambiar={refrescarRegistro}
                />
              </>
            )}

            {!otraCuenta && registro && enSala && (
              <div className="mt-8 rounded-2xl bg-verde/10 p-6" role="status">
                <p className="text-sm font-semibold uppercase tracking-wide text-verde">Asistencia registrada</p>
                <p className="mt-2 text-2xl font-extrabold">Hola, {registro.nombre}</p>
                <p className="mt-3 text-tinta/80">
                  {registro.derecho_voto
                    ? 'Tienes derecho a voto. Deja esta página abierta: aquí aparecerán las votaciones.'
                    : 'Puedes seguir la asamblea, pero según el censo no tienes derecho a voto.'}
                </p>
                {registro.representa && registro.representa.length > 0 && (
                  <div className="mt-4 rounded-xl bg-white p-4">
                    <p className="font-semibold">
                      Representas a {registro.representa.length} {registro.representa.length === 1 ? 'socio' : 'socios'}:
                    </p>
                    <ul className="mt-1 list-disc pl-5 text-tinta/80">
                      {registro.representa.map((nombre) => (
                        <li key={nombre}>{nombre}</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-sm text-tinta/70">Cuando haya una votación podrás votar también en su nombre.</p>
                  </div>
                )}
              </div>
            )}

            {!otraCuenta && registro && enSala && <VotacionSocio token={token} />}
            {!otraCuenta && registro && enSala && info.estado !== 'finalizada' && <TurnoSocio token={token} />}

            {!otraCuenta && !registro && info.estado !== 'convocada' && info.estado !== 'en_curso' && (
              <p className="mt-8 rounded-2xl bg-ambar/15 p-5" role="note">
                {info.estado === 'finalizada' ? 'Esta asamblea ya ha terminado.' : 'El registro de asistencia aún no está abierto.'}
              </p>
            )}

            {!otraCuenta && !registro && (info.estado === 'convocada' || info.estado === 'en_curso') && (
              <form onSubmit={enviar} className="mt-8" noValidate>
                <p className="mb-6 rounded-xl bg-white p-4 text-sm text-tinta/80 ring-1 ring-tinta/10">
                  <strong>Protección de datos.</strong> {info.asociacion} trata tu nombre, tu asistencia, tus delegaciones y
                  tu voto para celebrar esta asamblea y redactar el acta.{' '}
                  <Link to="/privacidad" className="font-semibold text-verde underline">
                    Más información
                  </Link>
                </p>
                {modo === 'delegar' && (
                  <p className="mb-4 rounded-xl bg-ambar/15 p-4 text-sm">
                    <strong>¿No puedes ir?</strong> Identifícate con tu código y elige al socio que votará en tu nombre. No
                    quedarás registrado en la sala.
                  </p>
                )}
                <label htmlFor="codigo" className="block text-lg font-bold">
                  Escribe el código de tu tarjeta
                </label>
                <p id="ayuda-codigo" className="mt-1 text-sm text-tinta/70">
                  6 letras y números. Da igual mayúsculas o minúsculas.
                </p>
                <input
                  id="codigo"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={9}
                  aria-describedby="ayuda-codigo"
                  aria-invalid={Boolean(error)}
                  placeholder="ABC 234"
                  className="mt-3 w-full rounded-xl border-2 border-tinta/20 bg-white px-4 py-4 text-center font-mono text-3xl tracking-widest uppercase focus:border-verde focus:outline-none"
                />
                {error && (
                  <p className="mt-3 font-semibold text-naranja" role="alert">
                    {error}
                  </p>
                )}
                <button type="submit" disabled={enviando} className="mt-5 w-full rounded-xl bg-verde px-5 py-4 text-lg font-bold text-white disabled:opacity-50">
                  {enviando ? 'Comprobando…' : modo === 'delegar' ? 'Continuar para delegar mi voto' : 'Registrar mi asistencia'}
                </button>
                {info.delegacion_movil && (
                  <button
                    type="button"
                    onClick={() => {
                      setModo(modo === 'asistir' ? 'delegar' : 'asistir')
                      setError(null)
                    }}
                    className="mt-3 w-full rounded-xl border-2 border-tinta/20 bg-white px-5 py-3 font-semibold hover:bg-tinta/5"
                  >
                    {modo === 'asistir' ? 'No puedo ir: delegar mi voto' : 'Estoy en la sala: registrar mi asistencia'}
                  </button>
                )}
                <p className="mt-6 text-xs text-tinta/70">
                  Para identificarte, este móvil abre una sesión anónima que solo sirve para esta asamblea: no guardamos tu
                  teléfono ni datos del dispositivo. Tu voto será secreto cuando la votación lo sea.
                </p>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  )
}
