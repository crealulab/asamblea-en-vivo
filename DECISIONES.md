# Decisiones técnicas y problemas resueltos

Registro de cada decisión importante y de cada problema resuelto, para la documentación final.

## 2026-12-14 · Plan aprobado

- **Stack**: React + Vite + TypeScript + Tailwind, Supabase (Auth, RLS, Realtime) y Netlify, tal como pedía el concurso.
- **Socios sin cuenta**: entran con el QR y un código personal de 6 caracteres que la app genera al importar el censo y que solo vale para esa asamblea. Usarán una sesión anónima de Supabase vinculada a su registro de asistencia.
- **Operaciones críticas en funciones SQL (RPC)**: registrar asistencia, delegar, votar y cerrar votación, para que las reglas no se puedan saltar desde el móvil.
- **Reglas por defecto de la LO 1/2002 (art. 12)**, configurables por asociación porque los estatutos pueden fijar otras: un tercio de quórum en primera convocatoria, cualquier número en segunda, mayoría simple y mayoría cualificada (más de la mitad de presentes y representados) para estatutos, disolución, disposición de bienes y remuneración de la junta.
- **Delegaciones**: las registra la secretaría al recibir la autorización escrita, con un límite configurable (2 por defecto). El representante emite un voto común por él y sus representados, con opción de votar distinto por cada uno.
- **Socios sin derecho a voto**: pueden registrarse como asistentes, pero no cuentan para el quórum ni votan.
- **Voto secreto**: al cerrar cada votación se guardan los totales y se borra la relación entre socio y opción; solo queda constancia de que votó. Los puntos nominales se marcan como tales.
- **Cumplimiento legal**: aviso si la convocatoria se envía con menos de 15 días de antelación, actas definitivas no modificables (se rectifican), registro de eventos de la sesión, minimización de datos (sin DNI ni teléfono), Supabase en región de la UE, IA sin datos personales.

## 2026-12-14 · Hito 1: esqueleto del proyecto

- **Vite 8 + React 19 + TypeScript**, plantilla oficial `react-ts`.
- **Tailwind CSS 4** con el plugin de Vite. Los colores de CreaLu se definen como tokens en `@theme` (`src/index.css`): `tinta`, `crema`, `verde`, `naranja` y `ambar`, así se usan como `bg-verde`, `text-tinta`, etc.
- **Inter autoalojada** con `@fontsource-variable/inter` en lugar de Google Fonts: no envía la IP de los visitantes a Google (RGPD) y funciona sin conexión externa.
- **React Router** con tres zonas de rutas (`/admin`, `/proyectar/:asambleaId`, `/a/:token`) y pantallas provisionales.
- **`netlify.toml`** con la redirección de SPA para que las rutas funcionen al recargar o al abrir el enlace del QR.
- **`.env` fuera del repositorio**: `.gitignore` ignora cualquier `.env*` salvo `.env.example`.
