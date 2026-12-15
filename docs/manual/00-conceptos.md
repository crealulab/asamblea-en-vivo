# 0. Conceptos básicos

Antes de empezar conviene saber qué papel tiene cada pieza. No hace falta memorizarlo: vuelve aquí cuando aparezca una palabra nueva.

## Las herramientas

| Herramienta | Qué es | Para qué la usamos |
| --- | --- | --- |
| **Terminal (PowerShell)** | Ventana donde se escriben órdenes de texto. | Instalar paquetes, arrancar la app, usar Git. |
| **Node.js** | Programa que ejecuta JavaScript fuera del navegador. | Hace funcionar Vite, los tests y las herramientas de desarrollo. |
| **npm** | Gestor de paquetes que viene con Node.js. | Descargar librerías (`npm install`) y lanzar comandos del proyecto (`npm run dev`). |
| **Git** | Control de versiones: guarda «fotos» (commits) del proyecto. | Volver atrás si algo se rompe y ver qué cambió en cada paso. |
| **GitHub** | Web donde se guardan repositorios Git en la nube. | Copia de seguridad, compartir el código y desplegar en Netlify. |
| **GitHub Desktop** | Programa con ventanas para usar Git sin comandos. | Alternativa visual a la terminal. |
| **Vite** | Herramienta que sirve la app mientras programamos y la empaqueta para publicarla. | `npm run dev` y `npm run build`. |
| **React** | Librería para construir interfaces con «componentes». | Todas las pantallas de la app. |
| **TypeScript** | JavaScript con tipos: el editor avisa de errores antes de ejecutar. | Todo el código de la app. |
| **Tailwind CSS** | Sistema de estilos a base de clases cortas (`bg-verde`, `p-4`). | Diseño visual con los colores de CreaLu. |
| **React Router** | Librería que decide qué pantalla se ve según la dirección (URL). | `/admin`, `/proyectar/…`, `/a/…`. |
| **Vitest** | Herramienta de tests automáticos. | Comprobar que las reglas de quórum y mayorías son correctas (hito 2). |
| **Supabase** | Base de datos Postgres en la nube con usuarios y tiempo real. | Guardar asambleas, socios y votos (a partir del hito 3). |
| **Netlify** | Servicio que publica la web en internet. | Tener la app accesible desde el móvil (hito 5). |

## Los tipos de archivo (y de código)

| Extensión | Tipo | Qué contiene | Ejemplo en el proyecto |
| --- | --- | --- | --- |
| `.html` | HTML (marcado) | La estructura de la página que abre el navegador. | `index.html` |
| `.css` | CSS (estilos) | Colores, tipografías y tamaños. | `src/index.css` |
| `.ts` | TypeScript | Lógica sin interfaz: cálculos, reglas, configuración. | `src/reglas/quorum.ts`, `vite.config.ts` |
| `.tsx` | TypeScript + JSX (React) | Componentes: lógica y aspecto juntos. JSX permite escribir algo parecido a HTML dentro de TypeScript. | `src/paginas/Portada.tsx` |
| `.test.ts` | Test (TypeScript) | Pruebas automáticas que comprueban otro archivo. | `src/reglas/quorum.test.ts` |
| `.mjs` | JavaScript (módulo) | Scripts que se ejecutan con Node.js. | `scripts/capturas.mjs` |
| `.json` | JSON (datos/configuración) | Configuración en formato clave-valor. | `package.json`, `tsconfig.json` |
| `.toml` | TOML (configuración) | Configuración legible por personas. | `netlify.toml` |
| `.md` | Markdown (documentación) | Texto con formato sencillo (títulos, listas, tablas). | `README.md`, este manual |
| `.env` | Variables de entorno | Claves secretas. **Nunca se sube a GitHub.** | `.env` (solo en tu ordenador) |
| `.svg` | Imagen vectorial | Dibujos que no pierden calidad al ampliar. | `public/favicon.svg` |

## Glosario rápido

- **Repositorio (repo)**: la carpeta del proyecto con todo su historial de Git.
- **Commit**: una foto del proyecto con un mensaje que explica qué cambió.
- **Push**: subir los commits de tu ordenador a GitHub.
- **Rama (branch)**: una línea de trabajo. Usamos `main`.
- **Dependencia**: librería de otra persona que usa el proyecto (aparece en `package.json`).
- **`node_modules`**: carpeta donde npm descarga las dependencias. Es enorme y no se sube a GitHub: se regenera con `npm install`.
- **Componente**: una pieza de interfaz reutilizable, como el logo o una tarjeta.
- **Ruta**: la parte de la dirección web después del dominio, por ejemplo `/admin`.
- **SPA (Single Page Application)**: una web que carga una vez y luego cambia de pantalla sin recargar.
- **Servidor de desarrollo**: el programa que Vite arranca en `http://localhost:5173` para ver la app mientras programas. Solo funciona en tu ordenador.
- **Build**: la versión empaquetada y optimizada de la app (carpeta `dist/`) que se publica en internet.
- **Test**: un pequeño programa que comprueba que otro funciona como se espera.
- **Quórum**: número mínimo de socios presentes o representados para que la asamblea pueda tomar acuerdos.
- **Mayoría simple / cualificada**: ver el [capítulo 5](05-hito-2.md).
- **Vibe coding**: programar describiendo lo que quieres a una IA y revisando lo que genera. Este manual existe para que entiendas y puedas repetir cada paso sin ella.
