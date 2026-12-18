/** Marca de la app o, si existe, logo y nombre de la asociación. */
export default function Logo({
  claro = false,
  logoUrl,
  nombre,
}: {
  claro?: boolean
  logoUrl?: string | null
  nombre?: string | null
}) {
  if (logoUrl) {
    return (
      <div className="flex max-w-64 items-center gap-2">
        <img src={logoUrl} alt="" className="h-8 w-8 rounded-md object-contain" />
        {nombre && (
          <span className={`truncate text-sm font-bold ${claro ? 'text-crema' : 'text-tinta'}`}>{nombre}</span>
        )}
      </div>
    )
  }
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
