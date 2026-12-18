/** Aviso visible en la sala y en la proyección mientras haya datos simulados. */
export default function DistintivoEnsayo({ grande = false }: { grande?: boolean }) {
  return (
    <p
      role="status"
      className={`inline-flex items-center gap-2 rounded-full border-2 border-dashed border-ambar bg-ambar/15 font-extrabold uppercase tracking-wide text-ambar ${
        grande ? 'px-5 py-2 text-xl' : 'px-3 py-1 text-sm'
      }`}
    >
      <span aria-hidden="true">●</span> Modo ensayo · datos simulados
    </p>
  )
}
