import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { QRCodeSVG } from 'qrcode.react'

import DistintivoEnsayo from '../componentes/DistintivoEnsayo'
import Logo from '../componentes/Logo'
import PanelQuorum from '../componentes/PanelQuorum'
import TurnosProyectados from '../componentes/TurnosProyectados'
import VotacionProyectada from '../componentes/VotacionProyectada'
import { COLUMNAS_ASOCIACION, filaAReglas, type FilaAsociacion } from '../lib/asociacion'
import { useAsistentes, useDelegaciones } from '../lib/asistencia'
import { hayEnsayo } from '../lib/ensayo'
import { useTurnos } from '../lib/turnos'
import { urlEntrada } from '../lib/entrada'
import { quorumDeLaSala } from '../lib/quorumSala'
import { registroAbierto } from '../lib/asamblea'
import { useAsambleaEnSala } from '../lib/salaAsamblea'
import { useSesion } from '../lib/sesion'
import { supabase } from '../lib/supabase'
import { horaDe } from '../lib/tiempo'
import { usePuntosVotacion } from '../lib/votacion'
import { aplicarMarca } from '../lib/marca'

/** Pantalla grande de la sala: QR de entrada y quórum en tiempo real. */
export default function Proyectar() {
  const { asambleaId = '' } = useParams()
  const { perfil } = useSesion()
  const { asamblea } = useAsambleaEnSala(asambleaId)
  const asistentes = useAsistentes(asambleaId)
  const delegaciones = useDelegaciones(asambleaId)
  const puntos = usePuntosVotacion(asambleaId)
  const turnos = useTurnos(asambleaId)
  const [asociacion, setAsociacion] = useState<FilaAsociacion | null>(null)

  // Las reglas de quórum son las de la asociación de la secretaría que proyecta.
  useEffect(() => {
    if (!perfil) return
    supabase
      .from('asociaciones')
      .select(COLUMNAS_ASOCIACION)
      .eq('id', perfil.asociacion_id)
      .maybeSingle<FilaAsociacion>()
      .then(({ data }) => setAsociacion(data))
  }, [perfil])

  useEffect(() => {
    if (asociacion) aplicarMarca(asociacion.tema)
  }, [asociacion])

  if (asamblea === null) return <p className="p-8">No se encuentra la asamblea o no es de tu asociación.</p>
  if (!asamblea || !asistentes || !delegaciones || !asociacion) return <p className="p-8 text-tinta/70">Cargando…</p>

  const url = urlEntrada(window.location.origin, asamblea.token_qr)
  const quorum = quorumDeLaSala(asistentes, delegaciones, asamblea.convocatoria_actual, filaAReglas(asociacion))
  const abierta = registroAbierto(asamblea)
  const registrados = asistentes.filter((a) => a.presente).length

  return (
    <div className="fondo-oscuro flex min-h-dvh flex-col bg-tinta text-crema">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="flex items-center justify-between px-8 py-5">
        <Logo claro logoUrl={asociacion?.logo_url} nombre={asociacion?.nombre} />
        <div className="flex items-center gap-4">
          {hayEnsayo(asistentes) && <DistintivoEnsayo grande />}
          <p className="text-lg text-crema/70">{asociacion.nombre}</p>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="grid flex-1 items-start gap-10 px-8 pb-10 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold lg:text-5xl">{asamblea.titulo}</h1>
          <p className="mt-3 text-2xl text-crema/80">
            {asamblea.estado === 'en_curso' && asamblea.iniciada_en
              ? `Constituida en ${asamblea.convocatoria_actual} convocatoria a las ${horaDe(new Date(asamblea.iniciada_en))}`
              : `${asamblea.convocatoria_actual === 'primera' ? 'Primera' : 'Segunda'} convocatoria`}
          </p>

          {asamblea.estado === 'en_curso' && turnos && (
            <div className="mt-8 max-w-xl">
              <TurnosProyectados turnos={turnos} minutos={asociacion.minutos_intervencion} />
            </div>
          )}
          {asamblea.estado === 'en_curso' && puntos && (
            <div className="mt-6 max-w-xl">
              <VotacionProyectada puntos={puntos} posibles={quorum.computables} asambleaId={asambleaId} />
            </div>
          )}
          {abierta ? (
            <div className="mt-10 max-w-xl">
              <PanelQuorum quorum={quorum} oscuro />
              <p className="mt-6 text-xl text-crema/70">
                {registrados} {registrados === 1 ? 'persona registrada' : 'personas registradas'} en la sala
              </p>
            </div>
          ) : (
            <p className="mt-8 rounded-2xl bg-ambar/20 p-5 text-xl text-ambar">
              El registro está cerrado. La secretaría debe abrirlo desde la sala de la asamblea.
            </p>
          )}
        </div>
        {abierta && (
          <div className="flex flex-col items-center lg:sticky lg:top-6">
            <div className="rounded-3xl bg-white p-6">
              {/* Nunca se corta: como mucho 340 px y, en pantallas bajas, el 42 % del alto. */}
              <QRCodeSVG value={url} size={340} level="M" marginSize={0} title="Código QR para registrarse en la asamblea" style={{ width: 'min(340px, 42vh)', height: 'auto' }} />
            </div>
            <ol className="mt-6 space-y-2 text-xl">
              <li>1. Escanea el QR con la cámara del móvil.</li>
              <li>2. Escribe el código de tu tarjeta.</li>
              <li>3. Deja la página abierta para votar.</li>
            </ol>
            <p className="mt-4 break-all text-center text-sm text-crema/60">{url}</p>
          </div>
        )}
      </main>
    </div>
  )
}
