import { createBrowserRouter } from 'react-router'

import Portada from './paginas/Portada'
import NoEncontrada from './paginas/NoEncontrada'
import RutaSecretaria from './componentes/RutaSecretaria'
import Entrar from './paginas/admin/Entrar'
import PlantillaAdmin from './paginas/admin/PlantillaAdmin'
import InicioAdmin from './paginas/admin/InicioAdmin'
import Configuracion from './paginas/admin/Configuracion'
import EditarAsamblea from './paginas/admin/EditarAsamblea'
import CensoAsamblea from './paginas/admin/CensoAsamblea'
import TarjetasCodigos from './paginas/admin/TarjetasCodigos'
import SalaAsamblea from './paginas/admin/SalaAsamblea'
import DelegacionesAsamblea from './paginas/admin/DelegacionesAsamblea'
import ActaAsamblea from './paginas/admin/ActaAsamblea'
import Historial from './paginas/admin/Historial'
import Proyectar from './paginas/Proyectar'
import EntradaSocio from './paginas/socio/EntradaSocio'

/**
 * Tres zonas de la app:
 * - /admin/*               consola de la secretaría (escritorio)
 * - /proyectar/:asambleaId panel para la pantalla grande
 * - /a/:token              entrada del socio desde el QR (móvil)
 */
export const router = createBrowserRouter([
  { path: '/', element: <Portada /> },
  { path: '/admin/entrar', element: <Entrar /> },
  {
    // Todo lo que cuelga de aquí exige sesión de secretaría.
    path: '/admin',
    element: <RutaSecretaria />,
    children: [
      {
        element: <PlantillaAdmin />,
        children: [
          { index: true, element: <InicioAdmin /> },
          { path: 'configuracion', element: <Configuracion /> },
          { path: 'historial', element: <Historial /> },
          { path: 'asambleas/nueva', element: <EditarAsamblea /> },
          { path: 'asambleas/:asambleaId', element: <EditarAsamblea /> },
          { path: 'asambleas/:asambleaId/censo', element: <CensoAsamblea /> },
          { path: 'asambleas/:asambleaId/tarjetas', element: <TarjetasCodigos /> },
          { path: 'asambleas/:asambleaId/sala', element: <SalaAsamblea /> },
          { path: 'asambleas/:asambleaId/delegaciones', element: <DelegacionesAsamblea /> },
          { path: 'asambleas/:asambleaId/acta', element: <ActaAsamblea /> },
        ],
      },
    ],
  },
  {
    // La pantalla para proyectar también exige sesión de secretaría (muestra el QR).
    path: '/proyectar',
    element: <RutaSecretaria />,
    children: [{ path: ':asambleaId', element: <Proyectar /> }],
  },
  { path: '/a/:token', element: <EntradaSocio /> },
  { path: '*', element: <NoEncontrada /> },
])
