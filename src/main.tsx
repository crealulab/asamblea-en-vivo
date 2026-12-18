import '@fontsource-variable/inter'
import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import AvisosApp from './componentes/AvisosApp'
import ProveedorSesion from './componentes/ProveedorSesion'
import { iniciarPwa } from './lib/pwa'
import { router } from './router'

iniciarPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProveedorSesion>
      <RouterProvider router={router} />
      <AvisosApp />
    </ProveedorSesion>
  </StrictMode>,
)
