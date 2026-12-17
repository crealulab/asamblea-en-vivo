import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { QRCodeSVG } from 'qrcode.react'

import Logo from '../componentes/Logo'
import { resumirAsistencia, useAsistentes } from '../lib/asistencia'
import { urlEntrada } from '../lib/entrada'
import { supabase } from '../lib/supabase'

interface DatosProyeccion {
  titulo: string
  estado: string
  token_qr: string
  asociaciones: { nombre: string } | null
}

/** Pantalla grande de la sala: QR de entrada y contador de asistentes en tiempo real. */
export default function Proyectar() {
  const { asambleaId = '' } = useParams()
  const [datos, setDatos] = useState<DatosProyeccion | null | undefined>(undefined)
  const asistentes = useAsistentes(asambleaId)

  useEffect(() => {
    supabase
      .from('asambleas')
      .select('titulo, estado, token_qr, asociaciones(nombre)')
      .eq('id', asambleaId)
      .maybeSingle<DatosProyeccion>()
      .then(({ data }) => setDatos(data))
  }, [asambleaId])

  if (datos === undefined) return <p className="p-8 text-tinta/70">Cargando…</p>
  if (datos === null) return <p className="p-8">No se encuentra la asamblea o no es de tu asociación.</p>

  const url = urlEntrada(window.location.origin, datos.token_qr)
  const resumen = resumirAsistencia(asistentes ?? [])
  const abierta = datos.estado === 'convocada' || datos.estado === 'en_curso'

  return (
    <div className="flex min-h-dvh flex-col bg-tinta text-crema">
      <header className="flex items-center justify-between px-8 py-5">
        <Logo claro />
        <p className="text-lg text-crema/70">{datos.asociaciones?.nombre}</p>
      </header>
      <main className="grid flex-1 items-center gap-10 px-8 pb-10 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold lg:text-5xl">{datos.titulo}</h1>
          {abierta ? (
            <ol className="mt-8 space-y-4 text-2xl">
              <li>1. Escanea el QR con la cámara del móvil.</li>
              <li>2. Escribe el código de tu tarjeta.</li>
              <li>3. Deja la página abierta para votar.</li>
            </ol>
          ) : (
            <p className="mt-8 rounded-2xl bg-ambar/20 p-5 text-xl text-ambar">
              El registro está cerrado. La secretaría debe abrirlo desde la sala de la asamblea.
            </p>
          )}
          <p className="mt-10 text-6xl font-extrabold tabular-nums text-verde" aria-live="polite">
            {resumen.presentes} <span className="text-3xl font-bold text-crema/70">de {resumen.total} registrados</span>
          </p>
          <p className="mt-2 text-xl text-crema/70">{resumen.presentesConVoto} con derecho a voto</p>
        </div>
        {abierta && (
          <div className="flex flex-col items-center">
            <div className="rounded-3xl bg-white p-6">
              <QRCodeSVG value={url} size={380} level="M" marginSize={0} title="Código QR para registrarse en la asamblea" />
            </div>
            <p className="mt-4 break-all text-center text-sm text-crema/60">{url}</p>
          </div>
        )}
      </main>
    </div>
  )
}
