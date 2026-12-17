import { createBrowserRouter } from 'react-router'

import Portada from './paginas/Portada'
import Marcador from './paginas/Marcador'
import NoEncontrada from './paginas/NoEncontrada'
import RutaSecretaria from './componentes/RutaSecretaria'
import Entrar from './paginas/admin/Entrar'
import PlantillaAdmin from './paginas/admin/PlantillaAdmin'
import InicioAdmin from './paginas/admin/InicioAdmin'
import Configuracion from './paginas/admin/Configuracion'
import EditarAsamblea from './paginas/admin/EditarAsamblea'
import CensoAsamblea from './paginas/admin/CensoAsamblea'
import TarjetasCodigos from './paginas/admin/TarjetasCodigos'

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
          { path: 'asambleas/nueva', element: <EditarAsamblea /> },
          { path: 'asambleas/:asambleaId', element: <EditarAsamblea /> },
          { path: 'asambleas/:asambleaId/censo', element: <CensoAsamblea /> },
          { path: 'asambleas/:asambleaId/tarjetas', element: <TarjetasCodigos /> },
        ],
      },
    ],
  },
  {
    path: '/proyectar/:asambleaId',
    element: <Marcador zona="Panel para proyectar" descripcion="Aquí irán el QR, el quórum en tiempo real y los resultados." />,
  },
  {
    path: '/a/:token',
    element: <Marcador zona="Acceso del socio" descripcion="Aquí el socio escribirá su código personal para registrarse y votar." />,
  },
  { path: '*', element: <NoEncontrada /> },
])
