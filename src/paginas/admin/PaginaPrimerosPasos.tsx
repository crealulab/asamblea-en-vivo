import PrimerosPasos from '../../componentes/PrimerosPasos'
import { useContextoAdmin } from '../../lib/contextoAdmin'

/** Asistente de primeros pasos de una asociación nueva (tras crearla en /admin/bienvenida). */
export default function PaginaPrimerosPasos() {
  const { asociacion } = useContextoAdmin()
  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-wide text-verde">Asociación creada</p>
      <h1 className="mt-1 text-3xl font-extrabold">{asociacion.nombre}</h1>
      <p className="mt-2 max-w-2xl text-tinta/70">
        Sigue estos pasos en el orden que quieras. Se marcan solos cuando los completas, y este resumen también aparece en el
        inicio hasta que termines.
      </p>
      <div className="mt-6">
        <PrimerosPasos />
      </div>
    </>
  )
}
