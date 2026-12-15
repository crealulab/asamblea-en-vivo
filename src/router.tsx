import { createBrowserRouter } from 'react-router'

import Portada from './paginas/Portada'
import Marcador from './paginas/Marcador'
import NoEncontrada from './paginas/NoEncontrada'

/**
 * Tres zonas de la app:
 * - /admin/*               consola de la secretaría (escritorio)
 * - /proyectar/:asambleaId panel para la pantalla grande
 * - /a/:token              entrada del socio desde el QR (móvil)
 */
export const router = createBrowserRouter([
  { path: '/', element: <Portada /> },
  {
    path: '/admin',
    element: <Marcador zona="Secretaría" descripcion="Aquí irán el inicio de sesión, las asambleas y la consola en directo." />,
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
