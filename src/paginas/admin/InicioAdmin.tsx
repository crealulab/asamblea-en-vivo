import { Link } from 'react-router'

import ListaAsambleas from '../../componentes/ListaAsambleas'
import PrimerosPasos from '../../componentes/PrimerosPasos'
import { filaAReglas } from '../../lib/asociacion'
import { useContextoAdmin } from '../../lib/contextoAdmin'
import { useSesion } from '../../lib/sesion'

/** Primera pantalla de la secretaría: a qué asociación pertenece y qué reglas tiene. */
export default function InicioAdmin() {
  const { perfil } = useSesion()
  const { asociacion } = useContextoAdmin()
  const reglas = filaAReglas(asociacion)

  const resumen = [
    ['Quórum en primera convocatoria', `${reglas.quorumPrimera.numerador}/${reglas.quorumPrimera.denominador} del censo con derecho a voto`],
    ['Mínimo en segunda convocatoria', `${reglas.quorumSegundaMinimo} ${reglas.quorumSegundaMinimo === 1 ? 'persona' : 'personas'}`],
    ['Delegaciones por persona', reglas.maxDelegaciones === 0 ? 'No se permite delegar' : `Hasta ${reglas.maxDelegaciones}`],
    ['Antelación de la convocatoria', `${reglas.diasAntelacionConvocatoria} días`],
    ['Entre primera y segunda convocatoria', `${reglas.minutosEntreConvocatorias} minutos`],
  ]

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-wide text-verde">Secretaría</p>
      <h1 className="mt-1 text-3xl font-extrabold">Hola, {perfil?.nombre}</h1>
      <p className="mt-2 text-lg text-tinta/80">{asociacion.nombre}</p>

      {!asociacion.es_demo && (
        <div className="mt-6">
          <PrimerosPasos compacto />
        </div>
      )}

      <ListaAsambleas asociacionId={asociacion.id} />

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10" aria-labelledby="titulo-reglas">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titulo-reglas" className="text-xl font-bold">
            Reglas de la asociación
          </h2>
          <Link to="/admin/configuracion" className="font-semibold text-verde underline-offset-4 hover:underline">
            Cambiar reglas
          </Link>
        </div>
        <dl className="mt-4 divide-y divide-tinta/10">
          {resumen.map(([termino, valor]) => (
            <div key={termino} className="flex flex-wrap justify-between gap-2 py-3">
              <dt className="text-tinta/70">{termino}</dt>
              <dd className="font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  )
}
