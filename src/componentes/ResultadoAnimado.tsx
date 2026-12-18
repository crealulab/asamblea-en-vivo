import { useEffect, useRef, useState } from 'react'

import { porcentajes, prefiereMenosMovimiento, valorContador } from '../lib/animacion'
import { resultadoDe, type PuntoVotacion } from '../lib/votacion'

const DURACION = 1500

/** Cuenta de 0 al valor con requestAnimationFrame. */
function useContador(objetivo: number, activo: boolean): number {
  const [valor, setValor] = useState(activo ? 0 : objetivo)
  useEffect(() => {
    if (!activo) return
    const inicio = performance.now()
    let id = 0
    const paso = (t: number) => {
      setValor(valorContador(objetivo, t - inicio, DURACION))
      if (t - inicio < DURACION) id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [objetivo, activo])
  return activo ? valor : objetivo
}

/** Confeti propio en un canvas (sin librerías): unos segundos y se apaga solo. */
function Confeti() {
  const lienzo = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = lienzo.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    canvas.width = canvas.offsetWidth
    canvas.height = canvas.offsetHeight
    const colores = ['#27935f', '#eba000', '#f6f1e7', '#e85d0c']
    const piezas = Array.from({ length: 140 }, () => ({
      x: Math.random() * canvas.width,
      y: -Math.random() * canvas.height * 0.5,
      vx: (Math.random() - 0.5) * 3,
      vy: 2 + Math.random() * 4,
      giro: Math.random() * Math.PI,
      color: colores[Math.floor(Math.random() * colores.length)],
      lado: 6 + Math.random() * 6,
    }))
    const inicio = performance.now()
    let id = 0
    const dibujar = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.globalAlpha = Math.max(0, 1 - (t - inicio - 2500) / 1000)
      for (const p of piezas) {
        p.x += p.vx
        p.y += p.vy
        p.giro += 0.1
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.giro)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.lado / 2, -p.lado / 4, p.lado, p.lado / 2)
        ctx.restore()
      }
      if (t - inicio < 3500) id = requestAnimationFrame(dibujar)
      else ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    id = requestAnimationFrame(dibujar)
    return () => cancelAnimationFrame(id)
  }, [])
  return <canvas ref={lienzo} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
}

/**
 * Resultado de una votación en la pantalla grande: las barras crecen, las cifras cuentan
 * y al final aparece el sello APROBADO o RECHAZADO (con confeti si se aprueba).
 * Para repetirla, el padre cambia la «key» del componente.
 */
export default function ResultadoAnimado({ punto }: { punto: PuntoVotacion }) {
  const animar = !prefiereMenosMovimiento()
  const [fase, setFase] = useState<'barras' | 'sello'>(animar ? 'barras' : 'sello')
  const [crecer, setCrecer] = useState(!animar)
  const si = useContador(punto.votos_si ?? 0, animar)
  const no = useContador(punto.votos_no ?? 0, animar)
  const abst = useContador(punto.votos_abstencion ?? 0, animar)
  const resultado = resultadoDe(punto)

  useEffect(() => {
    if (!animar) return
    const a = requestAnimationFrame(() => setCrecer(true))
    const b = setTimeout(() => setFase('sello'), DURACION + 300)
    return () => {
      cancelAnimationFrame(a)
      clearTimeout(b)
    }
  }, [animar])

  if (!resultado) return null
  const pct = porcentajes(punto.votos_si ?? 0, punto.votos_no ?? 0, punto.votos_abstencion ?? 0)
  const filas = [
    { texto: 'Sí', valor: si, pct: pct.si, color: 'bg-verde' },
    { texto: 'No', valor: no, pct: pct.no, color: 'bg-naranja' },
    { texto: 'Abstención', valor: abst, pct: pct.abstencion, color: 'bg-crema/60' },
  ]

  return (
    <div className="relative overflow-hidden rounded-3xl bg-crema/10 p-6">
      {fase === 'sello' && punto.aprobado && animar && <Confeti />}
      <p className="text-xl font-semibold uppercase tracking-wide text-crema/70">Resultado</p>
      <p className="mt-2 text-3xl font-extrabold">
        {punto.orden}. {punto.titulo}
      </p>
      <div className="mt-5 space-y-3" role="img" aria-label={`Sí ${punto.votos_si}, No ${punto.votos_no}, Abstención ${punto.votos_abstencion}`}>
        {filas.map((f) => (
          <div key={f.texto} className="flex items-center gap-4">
            <span className="w-36 shrink-0 text-2xl font-bold">{f.texto}</span>
            <div className="h-9 flex-1 overflow-hidden rounded-full bg-crema/10">
              <div className={`barra-resultado h-full rounded-full ${f.color}`} style={{ width: crecer ? `${Math.max(f.pct, f.valor > 0 ? 2 : 0)}%` : '0%' }} />
            </div>
            <span className="w-16 shrink-0 text-right text-4xl font-extrabold tabular-nums">{f.valor}</span>
          </div>
        ))}
      </div>
      <div className="mt-6 min-h-24" aria-live="polite">
        {fase === 'sello' && (
          <>
            <p
              className={`sello-resultado inline-block rounded-2xl border-4 px-6 py-2 text-5xl font-black tracking-wider ${
                punto.aprobado ? 'border-verde text-verde' : 'border-naranja text-naranja'
              }`}
            >
              {punto.aprobado ? 'APROBADO' : 'RECHAZADO'}
            </p>
            <p className="mt-3 text-xl text-crema/80">{resultado.explicacion}</p>
          </>
        )}
      </div>
    </div>
  )
}
