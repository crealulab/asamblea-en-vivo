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

## 2026-12-15 · Repositorio en GitHub y manual

- **Repositorio privado `crealulab/asamblea-en-vivo`**, con la identidad de Git configurada solo en el repositorio (no global), porque en el ordenador hay varias cuentas de GitHub.
- **Problema**: `git` no estaba en la terminal (solo GitHub Desktop). Se usó el Git interno de GitHub Desktop con su ruta completa.
- **Problema**: el primer `git push` dio `Repository not found` porque el repositorio no existía y la autorización no se hizo con la cuenta correcta. Se creó el repositorio en la web con la cuenta `crealulab` y se autorizó Git Credential Manager en modo navegador.
- **Manual educativo en `docs/manual/`**: un capítulo por hito, con comandos, código explicado y capturas, para poder rehacer el proyecto sin IA.
- **Capturas automáticas con `playwright-core` y el Edge instalado** (`npm run capturas`). Edge en modo `--headless --screenshot` cortaba las capturas de móvil porque tiene un ancho mínimo de ventana; Playwright simula el tamaño de pantalla de verdad. `playwright-core` no descarga navegadores.

## 2026-12-15 · Hito 2: motor de reglas

- **Lógica legal separada de la interfaz** en `src/reglas/`: funciones puras (reciben datos y devuelven un resultado, sin tocar pantalla ni base de datos). Así se prueban con tests y la misma lógica servirá al panel, la consola y el acta.
- **Vitest** para los tests: usa la misma configuración que Vite, no necesita nada más y es rápido.
- **Enteros y fracciones** en lugar de porcentajes decimales para el quórum (`1/3` y no `0,333`), y comparaciones con enteros (`si * 2 > base`) para evitar errores de redondeo en los casos límite.
- **Redondeo del quórum hacia arriba**: con 20 socios y un tercio hacen falta 7 personas, porque 6 no llegan al tercio (6,67).
- **Mayoría cualificada estricta**: «por encima de la mitad». Con 20 presentes y representados, 10 votos a favor no bastan; hacen falta 11. Las abstenciones y quien no vota no suman a favor.
- **Mayoría simple**: las abstenciones no cuentan y el empate rechaza.
- **Segunda convocatoria**: «cualquier número», pero nunca una asamblea con 0 personas.
- **Delegaciones**: se rechazan con un motivo legible (límite alcanzado, representante ausente, representado presente, sin derecho a voto, doble delegación, uno mismo).
- **Plazos**: aviso si la convocatoria se envía con menos días de los exigidos (15 por defecto) y bloqueo del paso a segunda convocatoria antes de la hora mínima (30 minutos por defecto). Los días se cuentan como días naturales en UTC para que el cambio de hora no reste un día.
- **Problema evitado**: si se restan dos fechas en milisegundos, el cambio de hora de marzo hace que un día tenga 23 horas y saldría un día menos de antelación. Por eso se cuentan los días a partir de la fecha (año, mes y día) y no de la hora, y hay un test que cruza el cambio de hora.
