import { textoQuorum, type QuorumSala } from '../lib/quorumSala'

/**
 * Barra de quórum: cuántos cuentan (presentes + representados) sobre el censo con voto,
 * con una marca en el umbral que hace falta. «oscuro» es la versión para proyectar.
 */
export default function PanelQuorum({ quorum, oscuro = false }: { quorum: QuorumSala; oscuro?: boolean }) {
  const total = Math.max(quorum.censoConDerecho, 1)
  const relleno = Math.min(quorum.computables / total, 1) * 100
  const umbral = Math.min(quorum.necesarios / total, 1) * 100
  const suave = oscuro ? 'text-crema/70' : 'text-tinta/70'

  return (
    <div>
      <p className={`font-extrabold tabular-nums ${oscuro ? 'text-6xl' : 'text-4xl'}`}>
        <span className={quorum.alcanzado ? 'text-verde' : 'text-naranja'}>{quorum.computables}</span>
        <span className={`${oscuro ? 'text-3xl' : 'text-xl'} font-bold ${suave}`}> de {quorum.necesarios} necesarios</span>
      </p>
      <div
        className={`relative mt-4 h-5 rounded-full ${oscuro ? 'bg-crema/15' : 'bg-tinta/10'}`}
        role="meter"
        aria-label="Quórum"
        aria-valuemin={0}
        aria-valuemax={quorum.censoConDerecho}
        aria-valuenow={quorum.computables}
        aria-valuetext={`${quorum.computables} de ${quorum.necesarios} necesarios`}
      >
        <div className={`h-5 rounded-full transition-all ${quorum.alcanzado ? 'bg-verde' : 'bg-naranja'}`} style={{ width: `${relleno}%` }} />
        <div className={`absolute -top-1 h-7 w-1 rounded ${oscuro ? 'bg-crema' : 'bg-tinta'}`} style={{ left: `calc(${umbral}% - 2px)` }} aria-hidden="true" />
      </div>
      <p className={`mt-3 ${oscuro ? 'text-2xl' : 'text-lg'} font-bold ${quorum.alcanzado ? 'text-verde' : 'text-naranja'}`} aria-live="polite">
        {textoQuorum(quorum)}
      </p>
      <p className={`mt-1 ${oscuro ? 'text-xl' : ''} ${suave}`}>
        {quorum.presentes} presentes + {quorum.representados} representados · censo con voto: {quorum.censoConDerecho}
      </p>
    </div>
  )
}
