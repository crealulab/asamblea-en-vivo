import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'

import Logo from '../../componentes/Logo'
import { fechaLarga, horaCorta } from '../../lib/asamblea'
import { mensajeRegistro, problemaCodigo, type InfoAsamblea, type RespuestaRegistro } from '../../lib/entrada'
import { useSesion } from '../../lib/sesion'
import { supabase } from '../../lib/supabase'

interface Registro {
  nombre: string
  derecho_voto: boolean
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

  const otraCuenta = sesion !== null && !sesion.user.is_anonymous
  const sesionAnonima = sesion !== null && sesion.user.is_anonymous === true

  // Datos públicos de la asamblea (funciona sin sesión).
  useEffect(() => {
    supabase
      .rpc('info_asamblea_por_token', { p_token: token })
      .maybeSingle<InfoAsamblea>()
      .then(({ data }) => setInfo(data ?? null))
  }, [token])

  // Si este móvil ya se registró antes, no se vuelve a pedir el código.
  useEffect(() => {
    if (!sesionAnonima) return
    supabase.rpc('mi_asistencia', { p_token: token }).then(({ data }) => {
      if (data) setRegistro(data as Registro)
    })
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

    const { data, error: errorRpc } = await supabase.rpc('registrar_asistencia', { p_token: token, p_codigo: codigo })
    setEnviando(false)
    if (errorRpc || !data) {
      setError('No hay conexión con el servidor. Revisa internet y vuelve a probar.')
      return
    }
    const respuesta = data as RespuestaRegistro
    if (respuesta.ok) setRegistro({ nombre: respuesta.nombre, derecho_voto: respuesta.derecho_voto })
    else setError(mensajeRegistro(respuesta))
  }

  return (
    <div className="min-h-dvh">
      <header className="bg-tinta px-4 py-4">
        <Logo claro />
      </header>
      <main className="mx-auto max-w-md px-4 py-8">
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
            <p className="text-sm font-semibold uppercase tracking-wide text-tinta/60">{info.asociacion}</p>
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

            {!otraCuenta && registro && (
              <div className="mt-8 rounded-2xl bg-verde/10 p-6" role="status">
                <p className="text-sm font-semibold uppercase tracking-wide text-verde">Asistencia registrada</p>
                <p className="mt-2 text-2xl font-extrabold">Hola, {registro.nombre}</p>
                <p className="mt-3 text-tinta/80">
                  {registro.derecho_voto
                    ? 'Tienes derecho a voto. Deja esta página abierta: aquí aparecerán las votaciones.'
                    : 'Puedes seguir la asamblea, pero según el censo no tienes derecho a voto.'}
                </p>
              </div>
            )}

            {!otraCuenta && !registro && info.estado !== 'convocada' && info.estado !== 'en_curso' && (
              <p className="mt-8 rounded-2xl bg-ambar/15 p-5" role="note">
                {info.estado === 'finalizada' ? 'Esta asamblea ya ha terminado.' : 'El registro de asistencia aún no está abierto.'}
              </p>
            )}

            {!otraCuenta && !registro && (info.estado === 'convocada' || info.estado === 'en_curso') && (
              <form onSubmit={enviar} className="mt-8" noValidate>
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
                  {enviando ? 'Comprobando…' : 'Registrar mi asistencia'}
                </button>
                <p className="mt-6 text-xs text-tinta/60">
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
