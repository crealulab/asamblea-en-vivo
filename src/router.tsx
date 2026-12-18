import { createBrowserRouter } from 'react-router'
import type { ReactNode } from 'react'

import Portada from './paginas/Portada'
import NoEncontrada from './paginas/NoEncontrada'
import RutaSecretaria from './componentes/RutaSecretaria'
import PlantillaAdmin from './paginas/admin/PlantillaAdmin'
import {
  ActaAsamblea,
  CargaPagina,
  CensoAsamblea,
  Configuracion,
  DelegacionesAsamblea,
  EditarAsamblea,
  EntradaSocio,
  Entrar,
  Historial,
  InicioAdmin,
  Privacidad,
  Proyectar,
  SalaAsamblea,
  TarjetasCodigos,
} from './rutasDiferidas'

const carga = (pagina: ReactNode) => <CargaPagina>{pagina}</CargaPagina>

/**
 * Tres zonas de la app:
 * - /admin/*               consola de la secretaría (escritorio)
 * - /proyectar/:asambleaId panel para la pantalla grande
 * - /a/:token              entrada del socio desde el QR (móvil)
 */
export const router = createBrowserRouter([
  { path: '/', element: <Portada /> },
  { path: '/admin/entrar', element: carga(<Entrar />) },
  {
    // Todo lo que cuelga de aquí exige sesión de secretaría.
    path: '/admin',
    element: <RutaSecretaria />,
    children: [
      {
        element: <PlantillaAdmin />,
        children: [
          { index: true, element: carga(<InicioAdmin />) },
          { path: 'configuracion', element: carga(<Configuracion />) },
          { path: 'historial', element: carga(<Historial />) },
          { path: 'asambleas/nueva', element: carga(<EditarAsamblea />) },
          { path: 'asambleas/:asambleaId', element: carga(<EditarAsamblea />) },
          { path: 'asambleas/:asambleaId/censo', element: carga(<CensoAsamblea />) },
          { path: 'asambleas/:asambleaId/tarjetas', element: carga(<TarjetasCodigos />) },
          { path: 'asambleas/:asambleaId/sala', element: carga(<SalaAsamblea />) },
          { path: 'asambleas/:asambleaId/delegaciones', element: carga(<DelegacionesAsamblea />) },
          { path: 'asambleas/:asambleaId/acta', element: carga(<ActaAsamblea />) },
        ],
      },
    ],
  },
  {
    // La pantalla para proyectar también exige sesión de secretaría (muestra el QR).
    path: '/proyectar',
    element: <RutaSecretaria />,
    children: [{ path: ':asambleaId', element: carga(<Proyectar />) }],
  },
  { path: '/a/:token', element: carga(<EntradaSocio />) },
  { path: '/privacidad', element: carga(<Privacidad />) },
  { path: '*', element: <NoEncontrada /> },
])
