# 2. Hito 1: esqueleto del proyecto e identidad visual

**Objetivo**: tener una app que arranca, con los colores y la tipografía de CreaLu, una portada y las direcciones de las tres zonas (secretaría, panel para proyectar y socio) preparadas para los siguientes hitos.

**Resultado**:

![Portada en escritorio](img/portada-escritorio.png)

## 2.1 Crear el proyecto con Vite

Desde la carpeta donde guardas tus proyectos:

```powershell
cd C:\Users\Lu\Documents\GitHub
```

```powershell
npm create vite@latest asamblea-en-vivo -- --template react-ts
```

- `npm create vite@latest` descarga el asistente de Vite y crea un proyecto nuevo.
- `asamblea-en-vivo` es el nombre de la carpeta.
- `--template react-ts` elige la plantilla **React + TypeScript**.

Entra en la carpeta e instala las dependencias de la plantilla:

```powershell
cd asamblea-en-vivo
```

```powershell
npm install
```

💡 La plantilla trae una página de ejemplo (contador, logos de Vite y React). La sustituiremos por la nuestra: puedes borrar `src/App.tsx`, `src/App.css` y `src/assets/`.

## 2.2 Instalar las librerías que necesitamos

```powershell
npm install tailwindcss @tailwindcss/vite
```

```powershell
npm install react-router @fontsource-variable/inter
```

| Paquete | Para qué |
| --- | --- |
| `tailwindcss` y `@tailwindcss/vite` | Tailwind CSS 4 y su conexión con Vite. |
| `react-router` | Las direcciones `/admin`, `/proyectar/…` y `/a/…`. |
| `@fontsource-variable/inter` | La tipografía Inter **dentro** de la app (sin pedirla a Google Fonts). |

Para revisar el código usamos **oxlint**, un revisor muy rápido:

```powershell
npm install -D oxlint
```

`-D` significa «dependencia de desarrollo»: solo se usa mientras programamos, no llega a la web publicada.

## 2.3 Configurar Vite para usar Tailwind

**Archivo** `vite.config.ts` · **Tipo**: TypeScript (configuración)

```ts
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
})
```

- `import … from …` trae código de otros paquetes.
- `plugins` es la lista de extensiones de Vite: una entiende React y la otra procesa Tailwind.

## 2.4 Colores y tipografía de CreaLu

**Archivo** `src/index.css` · **Tipo**: CSS con directivas de Tailwind

```css
@import 'tailwindcss';

/* Identidad visual CreaLu */
@theme {
  --font-sans: 'Inter Variable', system-ui, sans-serif;

  --color-tinta: #1f1f1f;
  --color-crema: #f6f1e7;
  --color-verde: #27935f;
  --color-naranja: #e85d0c;
  --color-ambar: #eba000;
}

html {
  @apply bg-crema text-tinta antialiased;
}
```

- `@import 'tailwindcss'` activa Tailwind.
- `@theme` define **tokens de diseño**. Al declarar `--color-verde`, Tailwind crea automáticamente clases como `bg-verde` (fondo), `text-verde` (texto) o `ring-verde` (borde). Así los colores de marca se escriben con su nombre en vez de con el código hexadecimal.
- `--font-sans` hace que Inter sea la letra por defecto.
- `@apply` aplica clases de Tailwind dentro del CSS: toda la página tiene fondo crema y texto tinta.

| Token | Color | Uso |
| --- | --- | --- |
| `tinta` | `#1F1F1F` | Texto y cabecera |
| `crema` | `#F6F1E7` | Fondo |
| `verde` | `#27935F` | Acción principal, «aprobado» |
| `naranja` | `#E85D0C` | Acento, avisos |
| `ambar` | `#EBA000` | Detalles, «pendiente» |

## 2.5 La página HTML

**Archivo** `index.html` · **Tipo**: HTML

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Asamblea en vivo</title>
    <meta name="theme-color" content="#1F1F1F" />
    <meta name="description" content="Quórum, votaciones y actas en directo para asambleas de asociaciones." />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- `lang="es"`: el idioma, importante para lectores de pantalla (accesibilidad).
- `viewport`: imprescindible para que se vea bien en el móvil.
- `theme-color`: color de la barra del navegador en el móvil.
- `<div id="root">`: caja vacía donde React dibuja toda la app.
- `<script … src="/src/main.tsx">`: carga nuestro código.

El icono de la pestaña es `public/favicon.svg` (un círculo verde con una marca de voto). Todo lo que está en `public/` se sirve tal cual.

## 2.6 Punto de entrada de React

**Archivo** `src/main.tsx` · **Tipo**: TypeScript + React

```tsx
import '@fontsource-variable/inter'
import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import { router } from './router'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
```

1. Carga la fuente Inter y los estilos.
2. Busca la caja `root` del HTML y le dice a React que dibuje ahí.
3. `RouterProvider` decide qué pantalla mostrar según la dirección.
4. `StrictMode` activa avisos extra de React durante el desarrollo.

## 2.7 Las rutas: qué pantalla corresponde a cada dirección

**Archivo** `src/router.tsx` · **Tipo**: TypeScript + React

```tsx
import { createBrowserRouter } from 'react-router'

import Portada from './paginas/Portada'
import Marcador from './paginas/Marcador'
import NoEncontrada from './paginas/NoEncontrada'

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
```

- Cada objeto `{ path, element }` une una dirección con una pantalla.
- `:asambleaId` y `:token` son **parámetros**: partes variables de la dirección. `/proyectar/123` mostrará el panel de la asamblea 123.
- `*` recoge cualquier dirección que no exista y muestra «Página no encontrada».
- `Marcador` es una pantalla provisional («En construcción») que reutilizamos hasta construir cada zona.

| Dirección | Pantalla | Pensada para |
| --- | --- | --- |
| `/` | Portada | Todos |
| `/admin` | Secretaría | Escritorio |
| `/proyectar/:asambleaId` | Panel para proyectar | Pantalla grande |
| `/a/:token` | Acceso del socio (desde el QR) | Móvil |

## 2.8 Componentes y páginas

### El logo

**Archivo** `src/componentes/Logo.tsx` · **Tipo**: componente React (TSX) con un dibujo SVG

```tsx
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
```

- Un **componente** es una función que devuelve lo que se ve en pantalla.
- `{ claro = false }` es una **prop** (parámetro): con `claro` el texto sale en crema para fondos oscuros.
- `{ claro?: boolean }` es el **tipo** (TypeScript): `claro` es opcional y vale verdadero o falso.
- En JSX se escribe `className` en lugar de `class`.
- `aria-hidden="true"` oculta el dibujo a los lectores de pantalla porque es decorativo.

### Clases de Tailwind que más usamos

| Clase | Significa |
| --- | --- |
| `flex items-center gap-2` | Elementos en fila, centrados verticalmente, con un hueco de 0,5 rem |
| `px-4 py-4` | Relleno horizontal y vertical |
| `text-3xl font-extrabold` | Texto grande y muy grueso |
| `text-tinta/80` | Color tinta al 80 % de opacidad |
| `rounded-2xl shadow-sm ring-1` | Esquinas redondeadas, sombra suave, borde fino |
| `sm:grid-cols-3` | En pantallas de 640 px o más, tres columnas |
| `min-h-dvh` | Al menos el alto de la pantalla del dispositivo |
| `hover:` / `focus-visible:` | Estilo al pasar el ratón / al navegar con teclado |

**Mobile-first**: las clases sin prefijo son para el móvil y las que llevan `sm:` se aplican a partir de 640 px. Primero se diseña para el móvil y luego se amplía.

### La portada

**Archivo** `src/paginas/Portada.tsx` · **Tipo**: página React (TSX)

```tsx
import { Link } from 'react-router'

import Logo from '../componentes/Logo'

const zonas = [
  { titulo: 'Secretaría', texto: 'Convoca la asamblea, carga el censo y dirige las votaciones.', ruta: '/admin', color: 'bg-verde' },
  { titulo: 'Panel para proyectar', texto: 'Quórum y resultados en directo en la pantalla grande.', ruta: '/proyectar/demo', color: 'bg-naranja' },
  { titulo: 'Soy socio', texto: 'Escanea el QR de la sala, regístrate y vota desde el móvil.', ruta: '/a/demo', color: 'bg-ambar' },
]

export default function Portada() {
  return (
    <div className="min-h-dvh">
      <header className="bg-tinta px-4 py-4 sm:px-8">
        <Logo claro />
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-16">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">
          Asambleas sin cuentas a mano ni actas eternas.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-tinta/80">
          Registro de asistentes por QR, quórum en tiempo real, votación desde el móvil y borrador del acta al terminar.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {zonas.map((zona) => (
            <Link key={zona.ruta} to={zona.ruta} className="group rounded-2xl bg-white p-6 shadow-sm ring-1 ring-tinta/10 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-3 focus-visible:outline-verde">
              <span className={`mb-4 block h-2 w-12 rounded-full ${zona.color}`} aria-hidden="true" />
              <h2 className="text-xl font-bold">{zona.titulo}</h2>
              <p className="mt-2 text-tinta/70">{zona.texto}</p>
            </Link>
          ))}
        </div>
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-8 text-sm text-tinta/60 sm:px-8">
        Proyecto de hackathon. Todos los datos de la demo son ficticios.
      </footer>
    </div>
  )
}
```

- `zonas` es una **lista de datos**. `zonas.map(...)` recorre la lista y dibuja una tarjeta por cada elemento: si mañana hay una cuarta zona, solo se añade un objeto.
- `key` es obligatorio en listas de React para que sepa identificar cada elemento.
- `Link` navega a otra pantalla sin recargar la página.
- `{zona.titulo}`: las llaves meten un valor de TypeScript dentro del JSX.

Así se ve en el móvil (390 px de ancho):

![Portada en el móvil](img/portada-movil.png)

### Pantalla provisional y página no encontrada

`src/paginas/Marcador.tsx` recibe `zona` y `descripcion` y muestra «En construcción». `src/paginas/NoEncontrada.tsx` muestra un mensaje y un botón para volver a la portada.

![Pantalla provisional de la secretaría](img/admin.png)

![Página no encontrada](img/no-encontrada.png)

## 2.9 Preparar el despliegue y proteger las claves

**Archivo** `netlify.toml` · **Tipo**: TOML (configuración de Netlify)

```toml
[build]
  command = "npm run build"
  publish = "dist"

# La app es una SPA: todas las rutas sirven index.html
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Sin la redirección, al abrir directamente `https://…/a/ABC123` (el enlace del QR) Netlify buscaría un archivo con ese nombre y daría error 404. Con ella, siempre sirve `index.html` y React Router muestra la pantalla correcta.

**Archivo** `.env.example` · **Tipo**: variables de entorno (plantilla)

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Es una plantilla **sin valores**. Las claves reales irán en `.env`, que está en `.gitignore`:

```text
# Claves y configuración local: nunca al repositorio
.env
.env.*
!.env.example
```

`.gitignore` es la lista de archivos que Git no debe guardar nunca. La línea `!.env.example` es una excepción: la plantilla sí se guarda.

## 2.10 Comprobar el hito

```powershell
npm run build
```

Debe terminar con `✓ built in …` y sin errores. `tsc -b` revisa los tipos de TypeScript y `vite build` genera `dist/`.

```powershell
npm run lint
```

Revisa el estilo del código con oxlint (configurado en `.oxlintrc.json`).

```powershell
npm run dev
```

Abre <http://localhost:5173> y comprueba:

- [ ] Fondo crema, cabecera tinta, logo verde y «en vivo» en naranja.
- [ ] Letra Inter.
- [ ] Las tres tarjetas llevan a sus pantallas «En construcción».
- [ ] Una dirección inventada muestra «Página no encontrada».
- [ ] En el móvil (o con el navegador estrecho) las tarjetas se apilan.

## 2.11 Decisiones de este hito

- **Inter autoalojada** en vez de Google Fonts: no se envía la IP de los socios a Google (RGPD) y funciona sin conexión externa.
- **Tokens de color en `@theme`**: los nombres de marca se usan directamente en las clases.
- **Una sola app con tres zonas** en vez de tres apps: menos configuración y despliegue único.

Todas están en `DECISIONES.md`.
