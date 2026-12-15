/** Marca de la app: un círculo verde con una marca de voto y el nombre. */
export default function Logo({ claro = false }: { claro?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <circle cx="16" cy="16" r="15" className="fill-verde" />
        <path d="M9 16.5l4.5 4.5L23 11.5" fill="none" stroke="#F6F1E7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={`text-lg font-bold tracking-tight ${claro ? 'text-crema' : 'text-tinta'}`}>
        Asamblea <span className="text-naranja">en vivo</span>
      </span>
    </div>
  )
}
