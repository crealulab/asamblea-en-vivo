# Decisiones técnicas y problemas resueltos

Registro de cada decisión importante y de cada problema resuelto, para la documentación final.

## Índice

- [2026-12-14 · Plan aprobado](#2026-12-14--plan-aprobado)
- [2026-12-14 · Hito 1: esqueleto del proyecto](#2026-12-14--hito-1-esqueleto-del-proyecto)
- [2026-12-15 · Repositorio en GitHub y manual](#2026-12-15--repositorio-en-github-y-manual)
- [2026-12-15 · Hito 2: motor de reglas](#2026-12-15--hito-2-motor-de-reglas)
- [2026-12-16 · Hito 3: base de datos en Supabase](#2026-12-16--hito-3-base-de-datos-en-supabase)
- [2026-12-16 · Hito 4: inicio de sesión de la secretaría y configuración de reglas](#2026-12-16--hito-4-inicio-de-sesión-de-la-secretaría-y-configuración-de-reglas)
- [2026-12-16 · Hito 5: publicación en Netlify](#2026-12-16--hito-5-publicación-en-netlify)
- [2026-12-16 · Hito 6: crear asamblea y orden del día](#2026-12-16--hito-6-crear-asamblea-y-orden-del-día)
- [2026-12-17 · Hito 7: importar censo desde CSV y generar códigos](#2026-12-17--hito-7-importar-censo-desde-csv-y-generar-códigos)
- [2026-12-17 · Hito 8: QR de la sala y entrada del socio con código](#2026-12-17--hito-8-qr-de-la-sala-y-entrada-del-socio-con-código)
- [2026-12-17 · Hito 9: panel de quórum en tiempo real y segunda convocatoria](#2026-12-17--hito-9-panel-de-quórum-en-tiempo-real-y-segunda-convocatoria)
- [2026-12-17 · Hito 10: voto delegado con límite](#2026-12-17--hito-10-voto-delegado-con-límite)
- [2026-12-17 · Hito 11: votación en vivo](#2026-12-17--hito-11-votación-en-vivo)
- [2026-12-17 · Hito 12: acta automática y PDF](#2026-12-17--hito-12-acta-automática-y-pdf)
- [2026-12-17 · Hito 13: historial](#2026-12-17--hito-13-historial)
- [2026-12-17 · Hito 14: redacción opcional de deliberaciones con IA](#2026-12-17--hito-14-redacción-opcional-de-deliberaciones-con-ia)
- [2026-12-17 · Hito 15: pulido y preparación de la demo](#2026-12-17--hito-15-pulido-y-preparación-de-la-demo)
- [2026-12-17 · Hito 16: personalización por asociación](#2026-12-17--hito-16-personalización-por-asociación)
- [2026-12-18 · Revisión de los hitos 14-16, requisitos legales y pulido final](#2026-12-18--revisión-de-los-hitos-14-16-requisitos-legales-y-pulido-final)
- [2026-12-18 · Hito 17: alta autónoma de asociaciones y app instalable](#2026-12-18--hito-17-alta-autónoma-de-asociaciones-y-app-instalable)
- [2026-12-18 · Hito 18: mejoras para la hackathon](#2026-12-18--hito-18-mejoras-para-la-hackathon)
- [2026-12-22 · Hito 19: delegar desde el móvil, censo permanente y convocatoria por email](#2026-12-22--hito-19-delegar-desde-el-móvil-censo-permanente-y-convocatoria-por-email)
- [2026-12-22 · Vídeo de la demo y entrega](#2026-12-22--vídeo-de-la-demo-y-entrega)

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

## 2026-12-16 · Hito 3: base de datos en Supabase

- **Proyecto en Central EU (Frankfurt)**, organización CreaLu en plan Free: los datos de los socios se quedan en la UE (RGPD).
- **Claves nuevas de Supabase**: la *publishable key* (`sb_publishable_…`) va en la app; la *secret key* (`sb_secret_…`) solo en los scripts del ordenador y nunca con el prefijo `VITE_`, porque Vite mete en la web publicada todo lo que empieza por `VITE_`. Las claves antiguas `anon` y `service_role` se retiran en 2027.
- **SQL versionado en `supabase/`** (`migrations/` para el esquema y `seed.sql` para los datos), que se pega en el SQL Editor en lugar de usar la CLI de Supabase: no hay que instalar nada más y cualquiera puede repetirlo desde el navegador.
- **Censo maestro y foto por asamblea**: `socios` es la relación de asociados de la asociación y `participantes` copia quién tenía derecho a voto el día de cada asamblea. Si mañana cambia el censo, las asambleas pasadas no cambian.
- **RLS en todas las tablas**, con funciones `security definer` y `search_path` vacío (`es_secretaria_de`, `es_secretaria_de_asamblea`, `mi_participante_en`) para comprobar permisos sin que las propias reglas se bloqueen y sin que se puedan engañar con tablas falsas.
- **Los socios no escriben en las tablas**: registrarse, delegar y votar lo harán funciones SQL que validan todo, en los hitos 8, 10 y 11.
- **Acta definitiva inmutable**: un disparador impide modificarla o borrarla; los errores se corrigen con un acta que la rectifica (`rectifica_a`).
- **Datos mínimos**: sin DNI, teléfono ni dirección. Los correos de ejemplo usan `example.com`, un dominio reservado que nunca entrega correo.
- **Cuenta de prueba con un script** (`npm run crear-cuenta-demo`) y no con SQL, porque los usuarios viven en Supabase Auth y se gestionan con su API de administración.
- **Comprobación automática** con `npm run comprobar-supabase`: usa solo la clave publicable, como el navegador, y verifica que sin sesión no se ve nada ni se puede escribir, y que la secretaría ve su censo.
- **El SQL se probó antes** en un PostgreSQL 16 local con una imitación de Supabase Auth, verificando las reglas RLS.
- **Problema**: en el navegador integrado de la app de Claude no funcionaba pegar con `Ctrl+V` en el SQL Editor (el portapapeles de Windows no llega a ese panel). Se cargó el texto en el editor de otra forma, comprobando que tenía exactamente la misma longitud que el archivo. Haciéndolo a mano en un navegador normal basta con copiar y pegar.
- **Problema**: al ejecutar `seed.sql`, Supabase muestra «Potential issue detected… destructive operations» por el `delete` inicial. Es esperado: ese `delete` solo borra la asociación de ejemplo para poder repetir el archivo.
- **Problema**: al pegar la secret key en `.env` se coló un espacio delante del valor y el script no la habría reconocido. Se detectó comprobando el formato (prefijo `sb_secret_`, longitud, espacios) sin mostrar nunca la clave, y se quitó el espacio.
- **Problema resuelto: «permission denied for table»**. En los proyectos nuevos de Supabase, las tablas creadas con SQL no dan permisos automáticos a los roles de la API (la casilla «Grant API access to new tables automatically» venía desmarcada). Postgres rechazaba las consultas antes de llegar a RLS. Solución: la migración `20261216000100_permisos.sql` con `GRANT` explícitos: nada para `anon` (sin sesión), lectura y escritura para `authenticated` (RLS filtra las filas) y todo para `service_role`. Lección: la seguridad tiene dos capas, GRANT (qué rol toca la tabla) y RLS (qué filas). La prueba local no lo detectó porque la imitación de Supabase concedía esos permisos por defecto; ahora la prueba local también parte sin permisos.

## 2026-12-16 · Hito 4: inicio de sesión de la secretaría y configuración de reglas

- **Sesión de Supabase Auth** (email y contraseña). supabase-js la guarda en el almacenamiento local del navegador solo para funcionar: no es una cookie de seguimiento, así que no hace falta banner de cookies.
- **La protección de rutas en React (`RutaSecretaria`) es solo comodidad**; la seguridad real son las reglas RLS: aunque alguien se salte la pantalla, la base de datos no le deja leer ni cambiar nada que no sea de su asociación.
- **Guardar con `.update(...).select('id')`**: si RLS bloquea la actualización, Supabase no da error sino 0 filas, así que la app comprueba que vuelve 1 fila para no decir «guardado» en falso.
- **Validación en dos niveles**: errores (valores imposibles, no deja guardar) y avisos (valores válidos pero distintos de la LO 1/2002: menos de 1/3, menos de 15 días, menos de 30 minutos), que recuerdan que solo valen si los estatutos lo dicen. La lógica está en `src/reglas/validarReglas.ts` con 10 tests.
- **Mínimo en segunda convocatoria**: la app exige al menos 1 persona aunque la base de datos admita 0.
- **Contexto de sesión separado** en `src/lib/sesion.ts` (contexto y hook) y `src/componentes/ProveedorSesion.tsx` (componente) para que la recarga en caliente de Vite funcione (regla only-export-components de oxlint).
- **Mensajes de error de Supabase Auth en español** y sin decir si lo que falla es el email o la contraseña, para no revelar qué cuentas existen.
- **Aviso de tamaño del bundle** (más de 500 kB, por supabase-js) aceptado por ahora; se puede trocear con `import()` en el hito de pulido.
- **Pruebas en el navegador**: los siete pasos de «Probar el hito 4» del README salieron como se esperaba. Al terminar se dejaron las reglas de la demo como estaban (1/3, 1, 2, 15, 30).

## 2026-12-16 · Hito 5: publicación en Netlify

- **Netlify, equipo de CreaLu Lab (`lucia-galan`), plan Free**. Sitio `asamblea-en-vivo`: <https://asamblea-en-vivo.netlify.app>. Netlify solo sirve archivos estáticos: no guarda datos de socios (encaja con el RGPD; los datos siguen en Supabase, Frankfurt).
- **Despliegue manual con la CLI** (`npm run build` y `npx netlify-cli@latest deploy --prod --dir dist`) por ahora. El despliegue automático al hacer push a GitHub queda para más adelante: hay que conectar el repositorio desde la web de Netlify o con `netlify init` en su terminal.
- **En Netlify solo están `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`**, que son públicas por diseño (la seguridad la pone RLS). Se subieron con un script que las lee del `.env` sin mostrarlas. La clave secreta nunca sale del `.env` del PC; se comprobó que su valor no aparece en `dist` (la única aparición del texto `sb_secret_` es una comprobación interna de supabase-js).
- **No se ha ejecutado `netlify init`** para no meter archivos de agente en el repositorio. `.netlify/` (el enlace local con el sitio) está en `.gitignore`.
- **Permiso de la CLI** guardado en `C:\Users\Lu\AppData\Roaming\netlify\Config\config.json`, fuera del proyecto. Se retira con `npx netlify-cli@latest logout`.
- **Login de la CLI con el método para agentes** (`login --request`, que da un enlace que se autoriza en el navegador, y `login --check` con el ticket), porque el login normal espera a un navegador. Tras pulsar *Authorize*, Netlify muestra una página de bienvenida («Construye con tu agente de IA favorito») que no hay que seguir.
- **Problema: el sitio nació privado**. Desde julio de 2026 los equipos nuevos de Netlify crean los proyectos privados por defecto («This site is private», error 401). Se puso en *Public* en Project configuration › General › Visitor access › Project visibility, solo para producción; las *previews* siguen privadas. No se cambió el valor por defecto del equipo.
- **Pruebas**: la portada, la redirección de `/admin` a `/admin/entrar`, la ausencia de la pista de desarrollo y la redirección SPA (todas las rutas responden 200 y una ruta inventada muestra la página «no encontrada» de la app) se comprobaron en la URL pública. Entrar con la cuenta de prueba, F5 en `/admin/configuracion` con sesión y cerrar sesión los probó Lucía (Claude no escribe contraseñas en sitios publicados): todo correcto.
- **Pendiente para el hito 8** (socios con QR): poner en Supabase › Authentication › URL Configuration la URL de Netlify como *Site URL*. El inicio de sesión con contraseña no lo necesita.

## 2026-12-16 · Hito 6: crear asamblea y orden del día

- **Mayoría propuesta según la materia**: estatutos, disolución, bienes y remuneración → cualificada (art. 12 LO 1/2002), pero la secretaría puede cambiarla. Si pone simple en una de esas materias sale un **aviso**, no un error, porque los estatutos pueden decir otra cosa.
- **La separación entre convocatorias sí es un error** (no deja guardar), porque usa la regla configurada por la propia asociación.
- **La fecha de envío de la convocatoria es opcional** al crear; si se rellena, se comprueba la antelación con `avisoAntelacion` del motor de reglas.
- **El orden del día se sustituye entero al guardar** (se borran los puntos y se vuelven a crear), porque la tabla exige que el número de orden no se repita y así reordenar es sencillo. No es atómico: si falla a medias, el formulario conserva lo escrito y basta con volver a guardar. Solo se permite en borrador o convocada, cuando aún no hay votos.
- **Cada creación o edición deja una línea en `registro_eventos`**, para justificar el acta.
- **La lógica está en `src/lib/asamblea.ts` con 15 tests**. Las fechas se leen como fecha local para evitar desfases de zona horaria.
- **Pruebas**: las cinco pruebas en local salieron como se esperaba. Queda creada la «Asamblea Extraordinaria de prueba (ficticia)» del 20 de marzo de 2027. Publicado en Netlify; sin sesión, `/admin/asambleas/nueva` lleva a la entrada.

## 2026-12-17 · Hito 7: importar censo desde CSV y generar códigos

1. **El CSV se lee en el navegador** con PapaParse (detecta si va separado por `;` o por `,`) y se valida con Zod. Si hay **una sola fila con error, no se importa nada**, para no tener un censo a medias.
2. **Columnas**: `numero_socio`, `nombre`, `apellidos`, `email` (opcional) y `derecho_voto` (si/no).
3. **Importar hace upsert de los socios por número de socio**: los que no vienen en el CSV no se borran del censo general, pero la lista de participantes de **esa** asamblea se sustituye entera.
4. **El derecho a voto se copia al participante al importar**: es la foto del censo a la fecha de la convocatoria.
5. **Códigos de 6 caracteres** con `crypto.getRandomValues` y muestreo por rechazo (sin sesgo). El alfabeto no tiene 0/O/1/I/L para que no se confundan al teclear: 31^6 ≈ 887 millones de combinaciones.
6. **No se puede reimportar** si la asamblea ya empezó o alguien está presente. La confirmación se hace en la página, no con `window.confirm`.
7. **Privacidad**: minimización (solo los datos necesarios, art. 5.1.c RGPD) y base en el art. 14 LO 1/2002 (relación de socios). Los códigos solo los ve la secretaría y se borran al cerrar.
8. **Las tarjetas no llevan URL ni token**, solo el código: el QR está en la sala.
9. **Pruebas**: las cinco pruebas en local salieron como se esperaba. La «Asamblea Extraordinaria de prueba (ficticia)» queda con un censo de 22 socios ficticios. El upsert añadió al censo general los socios 021 y 022, que no estaban en los datos de prueba (ahora hay 22 activos).

## 2026-12-17 · Hito 8: QR de la sala y entrada del socio con código

1. **El socio entra con una sesión anónima de Supabase Auth**, sin email ni contraseña: no hay cuentas de socio (minimización, art. 5.1.c RGPD).
2. **El socio nunca escribe en las tablas**: solo llama a funciones `security definer` con `search_path` vacío (`registrar_asistencia`, `mi_asistencia`, `info_asamblea_por_token`), que comprueban el token del QR, el estado (solo convocada o en curso) y el código.
3. **Un código vale para un solo móvil.** Si se intenta usar en otro, responde `codigo_ya_usado`, y solo la secretaría puede liberarlo.
4. **Contra quien pruebe códigos al azar**: 5 fallos por sesión bloquean 15 minutos, más el límite de Supabase de sesiones anónimas por IP. Con 31^6 ≈ 887 millones de códigos y unos 200 intentos por hora y por IP, adivinar uno es prácticamente imposible. **Pendiente para producción**: activar CAPTCHA (Cloudflare Turnstile), que Supabase recomienda para las sesiones anónimas.
5. **El límite de sesiones anónimas se sube de 30 a 200 por hora**, porque en la sala todos los móviles comparten la IP del wifi.
6. **El QR contiene solo la URL con el token** (32 caracteres aleatorios) y no sirve sin el código personal: QR + tarjeta son dos factores sencillos.
7. **La pantalla para proyectar exige sesión de secretaría.**
8. **Los contadores se actualizan con Supabase Realtime**, que respeta RLS.
9. **«Abrir el registro» pasa la asamblea de borrador a convocada.** El censo y el orden del día se pueden cambiar mientras nadie haya llegado.
10. **Si el navegador tiene sesión de secretaría, la entrada del socio avisa** en vez de mezclar sesiones.
11. **Pruebas**: las diez pruebas salieron como se esperaba. Al usar el código de Ana en otra sesión, la respuesta `codigo_ya_usado` no cuenta como intento fallido. Después, 5 códigos falsos seguidos dieron `demasiados_intentos` en el 5.º. La asamblea de prueba queda **Convocada**, con Ana (001) y Tomás (018, sin voto) registrados: 2 de 22, 1 de 19 con voto. Las comprobaciones desde Node crearon algunos usuarios anónimos de prueba en Supabase Auth.

## 2026-12-17 · Hito 9: panel de quórum en tiempo real y segunda convocatoria

1. **Constituir la asamblea y pasar a segunda convocatoria se hacen en el servidor**, con las funciones `iniciar_asamblea` y `pasar_a_segunda` (`security definer`, `search_path` vacío). Comprueban que quien llama es la secretaría de esa asamblea, el estado, la hora y, para constituir, el quórum. Así un fallo o una manipulación del navegador no puede iniciar una asamblea sin quórum ni antes de hora.
2. **El quórum se calcula igual en el navegador y en la base de datos**: `src/reglas/quorum.ts` para el panel y `quorum_asamblea` en SQL para la decisión. Ambos cuentan solo a socios con voto: los presentes más los representados (ausentes que han delegado en alguien presente). Los tests del motor de reglas cubren la parte del navegador.
3. **Las horas de la convocatoria se interpretan en hora de España peninsular** (`Europe/Madrid`) en el servidor. La segunda convocatoria nunca empieza antes de la primera más el margen mínimo de la asociación (30 minutos por defecto), aunque la convocatoria ponga otra hora.
4. **Al constituir se guarda la «foto» del quórum** (censo con voto, presentes, representados, necesarios) en `registro_eventos`. Al pasar a segunda se guarda el quórum que había en primera. El acta (hito 12) saldrá de ahí.
5. **Las delegaciones ya cuentan para el quórum** aunque todavía no se puedan registrar (hito 10): el panel escucha también la tabla `delegaciones` con Realtime.
6. **La pantalla proyectada y la sala se actualizan solas** cuando cambia la asamblea (Realtime sobre `asambleas`) y cuando llega alguien. Los botones se habilitan solos al llegar la hora (reloj cada 15 segundos), sin recargar.
7. **Pruebas**: las seis salieron como se esperaba. Con la asamblea de prueba a la hora de hoy (1.ª 09:45, 2.ª 10:15):
   - Primero marcó «1 de 7 necesarios».
   - Al registrar a 003 y 004 pasó a 3 de 7 sin recargar.
   - A las 10:15 pasó a segunda («3 de 1 necesarios»), y luego se constituyó en segunda a las 10:15.
   - Una sesión anónima recibe `sin_permiso` en `pasar_a_segunda` e `iniciar_asamblea`.

   La asamblea de prueba queda **En curso**, en segunda convocatoria, con 4 registrados (Ana, Carmen, David y Tomás).

## 2026-12-17 · Hito 10: voto delegado con límite

1. **Las delegaciones las registra la secretaría** al recibir la autorización por escrito del socio que delega (decisión aprobada en el plan). La casilla «He recibido la autorización por escrito» es obligatoria. Queda anotada en `registro_eventos` junto con la nota.
2. **El límite por representante (`max_delegaciones`) se comprueba en la función `registrar_delegacion`**, que bloquea la fila del representante (`for update`) para que dos registros simultáneos no lo superen. La secretaría ya no puede escribir directamente en la tabla: su política pasa a ser de solo lectura. Así el límite no se puede saltar.
3. **Reglas**:
   - Nadie se representa a sí mismo.
   - El que delega debe tener voto, estar ausente y no haber delegado ya.
   - El representante debe tener voto, estar presente y no haber delegado su propio voto.

   Son las mismas reglas que `src/reglas/delegaciones.ts`. Se comprueban en el navegador (para avisar) y en el servidor (para decidir).
4. **Si el socio que delegó llega a la sala, un trigger anula su delegación** y lo anota: la presencia personal revoca la representación.
5. **El representante debe estar presente al registrarla.** Si alguien delega antes de la asamblea, se registra cuando llega su representante.
6. **El socio ve en su móvil a quién representa** (`mi_asistencia` ampliada), y se actualiza con Realtime.
7. **Una delegación cuenta para el quórum solo si el representante sigue en la sala.**
8. **Realtime y borrados**: Supabase Realtime no puede aplicar un filtro por columna (`asamblea_id=eq.…`) a los eventos DELETE, porque de la fila borrada solo envía la clave primaria. Por eso, en las pruebas, la lista y la barra no se actualizaban al anular una delegación. `useDelegaciones` escucha ahora los INSERT de la asamblea con filtro y todos los DELETE sin filtro, y relee la lista; con ese cambio se actualizan bien. Además, las pantallas que ya estaban abiertas antes de ejecutar la migración no recibieron avisos de la tabla hasta recargarlas, una sola vez.
9. **Pruebas**: las nueve salieron como se esperaba (límite de la asociación: 2).
   - El formulario pide la autorización escrita. Elena y Fermín se registraron como representados por Ana (2/2), y una tercera delegación quedó bloqueada.
   - Desde la sesión de la secretaría, la función respondió `limite` y la inserción directa en la tabla falló por RLS. Una sesión anónima recibió `sin_permiso`.
   - La pantalla proyectada pasó a 3 representados. El móvil de Ana mostró «Representas a 2 socios», y al anular la de Fermín pasó a 1 sin recargar.
   - Cuando Elena se registró en la sala, su delegación desapareció sola. Quedaron los tres tipos de eventos.

   La comprobación del límite y de RLS con la secretaría se hizo desde la pestaña de localhost que ya tenía la sesión abierta, sin escribir la contraseña en ningún script. La asamblea de prueba queda **En curso**, con 5 presentes (Ana, Carmen, David, Elena y Tomás) y dos delegaciones: Ana representa a Fermín y Carmen a Gloria.

## 2026-12-17 · Hito 11: votación en vivo

1. **Abrir, votar y cerrar son funciones SQL que lo comprueban todo**: `abrir_votacion`, `emitir_votos` y `cerrar_votacion`.
   - La asamblea tiene que estar en curso, y solo puede haber una votación abierta a la vez.
   - Quien vota necesita derecho a voto y estar presente o representado.
   - Cada persona vota una sola vez por punto.
   - Todo o nada: si un voto del lote no vale, no se guarda ninguno.
2. **Voto secreto real.** Mientras la votación está abierta nadie lee las opciones, ni siquiera la secretaría: la política de lectura de `votos` solo deja ver los nominales o los ya cerrados. Al cerrar se guardan los totales y se borra la opción de cada voto; solo queda quién votó.
3. **Con la votación abierta solo se muestra la participación** («Han votado X de N»), para no influir. El resultado sale al cerrar. El contador `votos_emitidos` de `puntos_orden` permite el tiempo real sin exponer los votos.
4. **El representante vota por defecto lo mismo por todos** (voto común) y puede votar distinto por cada representado (decisión aprobada en el plan). Siempre hay una pantalla de confirmación, y el voto no se puede cambiar.
5. **La base de la mayoría** son los presentes y representados con voto en el momento de cerrar, más quien ya votó aunque luego se liberara su código. Es el mismo cálculo que `src/reglas/mayorias.ts`, y el resultado se guarda.
6. **Un trigger guardián** impide cambiar el estado y los resultados fuera de esas funciones, y también editar o borrar puntos ya votados. Las funciones se identifican con una variable de la transacción (`asamblea.votacion`) que el navegador no puede poner.
7. **Con una votación abierta no se registran ni anulan delegaciones.** Si llega el socio representado, su delegación se anula igualmente; si su representante ya había votado por él, ese voto vale.
8. **Los puntos son secretos por defecto.** El voto nominal existe en la base de datos, pero el editor aún no tiene la casilla para elegirlo: queda pendiente para el pulido.
9. **Quien llega con la votación abierta puede votar.**
10. **Pruebas**: las ocho salieron como se esperaba.
    - **Punto 1** (mayoría simple):
      - Ana votó Sí por ella y por Fermín desde el móvil, con pantalla de confirmación.
      - Carmen votó No por ella y Abstención por Gloria, en un solo envío. David votó Sí.
      - Tomás (sin voto) recibió `sin_derecho_voto`. Ana, al repetir, recibió `ya_votado`, y al votar por Gloria, `no_representado`.
      - Con la votación abierta, la secretaría leyó 0 votos de ese punto. Registrar y anular delegaciones dio `votacion_abierta`, y cambiar el estado directamente lo bloqueó el trigger.
      - Al cerrar: Sí 3 · No 1 · Abstención 1 · Sin votar 1, sobre una base de 6. APROBADO. Los 5 votos quedaron sin opción (null).
    - **Punto 3** (mayoría cualificada): Sí 3 · No 2 · Abstención 1, base 6. RECHAZADO, porque hacían falta 4.
    - **Puntos ya votados**: editar el título o borrar el punto da error.

    Para que votaran socios registrados antes desde scripts (sus sesiones ya no existían), se liberaron sus códigos y se volvieron a registrar con una sesión anónima nueva. La asamblea de prueba queda **En curso**, con los puntos 1 y 3 votados y el 2 pendiente.

## 2026-12-17 · Hito 12: acta automática y PDF

1. **Finalizar es una función SQL** (`finalizar_asamblea`).
   - Exige que la asamblea esté en curso y sin ninguna votación abierta.
   - Guarda la hora de cierre y la foto del quórum en `registro_eventos`.
   - Borra los códigos personales, el vínculo con los móviles (`auth_uid`) y los intentos de acceso: es la conservación mínima del RGPD. Las sesiones anónimas siguen en Supabase Auth, pero ya sin vínculo con ningún socio ni permiso.
2. **Una asamblea finalizada no se puede cambiar.** Lo impide un trigger. La futura función para reiniciar la demo usará la variable de transacción `asamblea.mantenimiento`.
3. **El borrador se genera en el navegador con una función pura** (`generarActa` en `src/lib/acta.ts`, con tests) a partir de los datos guardados. Lleva el contenido de un acta:
   - Lugar, fecha y horas, siempre en hora de España.
   - Convocatoria, presentes y representados, y el quórum al constituirse.
   - Orden del día y deliberaciones, que se completan a mano.
   - Acuerdos con el resultado de cada votación: en las secretas solo los totales, en las nominales también los nombres.
   - Firmas, con el Vº Bº de la presidencia.
4. **Markdown sencillo con un lector propio**, sin HTML (`src/lib/markdown.ts`), en lugar de una librería. El texto nunca se interpreta como código, así que no hay riesgo de inyectarlo en la página.
5. **PDF con la hoja de impresión del navegador** y su opción «Guardar como PDF» (decisión del plan). No añade dependencias.
   - Formato A4 con márgenes de 2 cm (`@page`).
   - Menús y botones con `print:hidden`.
   - El borrador se imprime con la marca BORRADOR.
6. **Definitiva y rectificación.**
   - No se puede marcar como definitiva con partes «[Completa aquí…]» pendientes.
   - La definitiva se marca con una función (`marcar_acta_definitiva`) que lo anota en el registro.
   - Un trigger impide modificar o borrar una definitiva; los errores se corrigen con una rectificación (`rectifica_a`).
   - Una rectificación solo puede referirse a una definitiva de la misma asamblea.
   - Como mucho hay un borrador a la vez, garantizado por un índice único parcial.
7. **El acta solo se puede crear cuando la asamblea ha finalizado.** Lo comprueba un trigger al insertar.
8. **Pruebas**: las siete salieron como se esperaba.
   - **Antes de finalizar**: la página del acta pide finalizar primero. Con la votación del punto 2 abierta, finalizar respondió `votacion_abierta`.
   - **Al finalizar**, después de que Ana votara el punto 2 y se cerrara la votación (Sí 2, aprobado):
     - Los 22 participantes quedaron sin código ni móvil vinculado, y se anotó `asamblea_finalizada`.
     - Cambiar el estado de la asamblea dio «La asamblea está finalizada…».
     - Al intentar votar, el móvil de Ana recibió `sin_permiso`.
   - **Borrador**: salió completo y con las horas en hora de España.
   - **Definitiva**:
     - Con 6 partes pendientes no deja marcarla.
     - Una vez definitiva, editarla o borrarla da error. Marcarla otra vez da `ya_definitiva`, e insertar un acta ya definitiva da error.
   - **PDF**: solo contiene el acta (3 páginas A4).
   - **Rectificación**: se creó como borrador, y un segundo borrador lo bloquea el índice único.
9. **Detalles observados**:
   - El quórum del acta es el del momento de constituirse: 3 presentes y 0 representados, porque las delegaciones se registraron después.
   - En el acta de prueba, Carmen, David, Elena y Tomás figuran como llegados a las 13:10–13:11, porque en las pruebas del hito 11 se volvieron a registrar.
   - Hay plurales que no concuerdan cuando el número es 1: «1 abstenciones», «1 no votaron». Queda para el pulido.

## 2026-12-17 · Hito 13: historial

1. **El historial muestra solo las asambleas finalizadas**, y «Mis asambleas» solo las pendientes. Cada lista enlaza con la otra.
2. **Una sola consulta con recursos anidados de PostgREST**, en lugar de una consulta por asamblea. Trae de cada asamblea los puntos, las actas y el evento `asamblea_finalizada`; este último se filtra con `.eq('registro_eventos.tipo', …)`.
3. **La asistencia que se muestra es la foto guardada al finalizar**, no un recálculo, porque al finalizar se borran los vínculos con los móviles. Si falta el evento, no se inventa.
4. **El estado del acta se calcula mirando todas sus versiones**: sin acta, borrador, definitiva, rectificación en borrador o rectificada. Un aviso cuenta las asambleas sin acta o con el acta en borrador.
5. **La búsqueda y el filtro por año se hacen en el navegador**, porque una asociación pequeña tiene pocas asambleas. La búsqueda no distingue tildes ni mayúsculas: el texto se normaliza con NFD y se le quitan los diacríticos.
6. **Sin migración**: RLS ya limita a la secretaría a las asambleas de su propia asociación, y una sesión anónima no ve ninguna.
7. **Pruebas**: las cinco salieron como se esperaba.
   - **Inicio**: ya no muestra la asamblea finalizada y tiene el enlace al Historial. El menú tiene «Historial».
   - **Historial**: muestra «2 aprobados · 1 rechazado · 4 presentes y 2 representados de 19» y «Rectificación en borrador», lo mismo que dice el acta.
   - **Segunda asamblea**: para tener otra que filtrar, creé con la sesión de la secretaría «Asamblea Ordinaria de prueba para el historial (ficticia)». Tiene un punto con votación y ruegos y preguntas, y siguió el mismo camino que la app: censo, registro, Ana entró con su código, segunda convocatoria, constituida y finalizada sin votar. Sale con «0 aprobados · 0 rechazados · 1 sin votar», «Sin acta» y el aviso de acta sin terminar.
   - **Búsqueda**: «extraordinaria» y «EXTRAORDINÁRIA» encuentran solo la extraordinaria; «historial» con el año 2026 encuentra solo la ordinaria.
   - **Rectificación**: completada y marcada como definitiva desde «Ver acta →»; la etiqueta pasa a «Acta rectificada».
   - **Seguridad**: una sesión anónima ve 0 asambleas y 0 actas.
8. **Detalle observado**: con un número 1 sale «1 presentes». Queda para el pulido, junto con los plurales del acta.

## 2026-12-17 · Hito 14: redacción opcional de deliberaciones con IA

1. **La IA es una ayuda opcional y el acta sigue siendo revisable**: genera solo borradores de las deliberaciones; no marca el acta como definitiva ni altera los resultados de las votaciones.
2. **La clave del proveedor queda en el servidor**: Netlify ejecuta `netlify/functions/redactar-acta.mjs` y lee `IA_API_KEY`, `IA_API_URL` e `IA_MODELO` como variables de entorno privadas.
3. **La petición exige sesión de secretaría**: la función valida el token de Supabase y consulta la asamblea con RLS antes de llamar al proveedor.
4. **Se minimiza lo enviado**: no se envían nombres, asistentes, delegaciones, votos nominales ni datos del censo. Solo los títulos de los puntos, una nota libre escrita por la secretaría y una instrucción para no inventar hechos.
5. **Se protege la redacción**: se limita el tamaño de la petición y el proveedor debe devolver JSON con textos; si falla, el borrador conserva las marcas y el usuario puede escribirlo a mano.
6. **Correcciones menores**: el Historial busca explícitamente el evento `asamblea_finalizada` en lugar de asumir el primer evento, y los textos de asistencia y votaciones usan concordancia en singular y plural.

## 2026-12-17 · Hito 15: pulido y preparación de la demo

1. **Votación nominal configurable**: el editor permite marcar un punto como nominal. Por defecto sigue siendo secreto, y el valor se guarda y se carga junto al punto.
2. **Carga por rutas**: las pantallas administrativas y de móvil se cargan con `React.lazy`; la navegación inicial trae menos código y Vite genera varios archivos en lugar de un único bundle grande.
3. **Accesibilidad básica**: las páginas principales tienen enlace «Saltar al contenido», el contenido puede recibir foco y los controles mantienen etiquetas visibles o equivalentes accesibles.
4. **Comprobación final**: el script de Supabase verifica también que los puntos de la demo sean secretos por defecto.
5. **Pendientes externos de producción**: Cloudflare Turnstile para sesiones anónimas y despliegue automático de Netlify quedan fuera del hackathon y deben configurarse por el equipo en Supabase/Netlify; no conviene guardar esos secretos en el repositorio.

## 2026-12-17 · Hito 16: personalización por asociación

1. **CreaLu sigue siendo el tema inicial**: el esquema y la migración dejan `crealu` por defecto para todas las asociaciones.
2. **Temas cerrados y contrastados**: CreaLu, Bosque, Océano, Uva y Coral son paletas predefinidas, no colores libres. Así se evitan combinaciones ilegibles.
3. **Logo en Storage**: se permite PNG, JPG/JPEG y WebP de hasta 2 MB. El bucket `logos` es público para leer las imágenes, pero solo permite subirlas, reemplazarlas o borrarlas a usuarios que sean secretaría de la asociación indicada en la carpeta.
4. **Aplicación en toda la experiencia**: el tema se aplica al panel de administración, la entrada del socio y la pantalla proyectada. El logo reemplaza la marca de Asamblea en vivo dentro de esas superficies.
5. **Vista previa y privacidad**: se muestra el logo sobre la cabecera oscura antes de guardar. No se permiten SVG ni datos personales en el archivo.

## 2026-12-18 · Revisión de los hitos 14-16, requisitos legales y pulido final

Revisión del trabajo hecho en VS Code (commit a5ec859) y arreglos. Migración `20261218090000_privacidad_y_pulido.sql`.

1. **Problema resuelto: la IA escribía en el sitio equivocado**. `aplicarRedaccionIA` sustituía todas las marcas «[Completa aquí…]» por orden. Si la presidencia o la secretaría estaban sin rellenar, la deliberación del punto 1 acababa en «Presidencia:». Ahora solo se tocan las líneas «*Deliberaciones:* [Completa aquí…]», emparejadas con su «### N.» por número, y se respetan las deliberaciones escritas a mano. Tests con presidencia vacía, un punto escrito a mano y puntos sin votación.
2. **Una nota por punto**: antes se mandaba la misma nota para todos los puntos. Ahora hay un campo por cada punto pendiente, y solo se envían los que tienen nota.
3. **Límite de gasto de la IA**: 10 usos por hora y asamblea, contados por `registrar_uso_ia()` en una tabla propia (`usos_ia`, sin acceso directo), y no en `registro_eventos`, para no mezclar el gasto de la IA con el registro que justifica el acta. Un bloqueo por asamblea (`pg_advisory_xact_lock`) evita que dos clics seguidos se salten el límite. La función de Netlify también corta al proveedor a los 20 s (504) y trata una respuesta que no es JSON (502).
4. **Logos**: se quita la política de lectura del bucket público (las URL siguen funcionando, pero ya no se pueden listar los archivos) y `logo_url` solo admite URL del bucket `logos` del propio Storage.
5. **Información de privacidad** en `/privacidad` como plantilla con huecos «[Completa aquí…]». La asociación es la responsable; la app no puede saber su CIF ni su dirección. Aviso breve en la entrada del socio y aviso de categorías especiales en la importación del censo y en el README.
6. **Derechos de los socios**: `exportar_datos_socio()` devuelve en JSON la ficha, las asistencias, las delegaciones y los votos nominales (los secretos no, porque no están unidos a la persona). `anonimizar_socio()` deja como nombre «Socio anonimizado» seguido de su número de socio, vacía el email, le da de baja y borra sus códigos pendientes. Los recuentos y las actas definitivas no cambian (art. 17.3.b RGPD). No hace falta `asamblea.mantenimiento`: ni `socios` ni `participantes` tienen el trigger de asamblea finalizada. No se permite durante una asamblea en curso.
7. **Reiniciar la demostración**: columna `asociaciones.es_demo` (solo la de ejemplo), protegida por un trigger para que ninguna secretaría marque su asociación real como demo y la pueda borrar. `reiniciar_demo()` levanta las protecciones (`asamblea.mantenimiento` y `asamblea.votacion`) solo dentro de su transacción y las restaura al terminar. `proteger_acta_definitiva` respeta ahora `asamblea.mantenimiento`, que el navegador no puede activar.
8. **Pequeños**: «3 en totals» pasa a «3 en total»; la vista previa sin logo es legible (crema sobre tinta); «Saltar al contenido» también en la entrada del socio, la proyección y la privacidad; guion de 5 minutos en `docs/guion-demo.md`.
9. **Orden de despliegue**: la app pide `es_demo`, así que la migración va antes que el despliegue.

## 2026-12-18 · Hito 17: alta autónoma de asociaciones y app instalable

Migración `20261218120000_alta_asociaciones.sql`. Hasta ahora una secretaría solo existía si alguien con la clave secreta ejecutaba `scripts/crear-cuenta-demo.mjs`: nadie podía empezar a usar la app solo.

1. **Alta con email y contraseña, con confirmación**: cualquiera puede crear una cuenta en `/alta`, pero no puede crear su asociación hasta confirmar el email. Lo comprueba la base de datos (`auth.users.email_confirmed_at`), no la pantalla. Las sesiones anónimas de los socios no cuentan como cuentas.
2. **La asociación la crea una función, no un `insert`**: `crear_mi_asociacion()` (security definer) es el único camino. Crea la asociación con las reglas por defecto de la ley, el perfil de secretaría y la aceptación de las condiciones en una sola transacción, y rechaza una segunda asociación para la misma cuenta. Así no hace falta abrir `insert` en `asociaciones` ni en `perfiles_secretaria`.
3. **Condiciones versionadas**: `/condiciones` es una plantilla con el contrato de encargado (art. 28 RGPD). La versión (`VERSION_CONDICIONES`) se guarda en `aceptaciones_condiciones` con la fecha. Si el texto cambia, se sube la versión.
4. **Sin revelar cuentas**: el alta y «¿Olvidaste tu contraseña?» responden lo mismo exista o no el email.
5. **Asistente de primeros pasos sin tabla nueva**: cada paso se deduce de los datos (logo o tema, asambleas, socios). La única excepción es «Reglas»: se da por revisado al abrir **Configuración** y se recuerda en el navegador, porque las reglas por defecto ya son válidas y no hay nada que guardar. El censo va después de la primera asamblea porque se importa dentro de ella.
6. **Redirección segura**: una cuenta con sesión pero sin perfil va a `/admin/bienvenida`. Para que una secretaría existente no pase por ahí un instante mientras se lee su perfil, la sesión se considera «cargando» hasta tener el perfil de ese usuario.
7. **Service worker propio en vez de `vite-plugin-pwa`**: el plugin aún no declara compatibilidad con Vite 8 y arrastra Workbox entero. El nuestro tiene unas 60 líneas (`pwa/sw-plantilla.js`). Un plugin de 25 líneas en `vite.config.ts` lo genera en cada build con una versión nueva y la lista de archivos. Solo guarda la estructura de la app; **nunca** Supabase ni `/.netlify/functions`, porque un quórum o un resultado guardados serían peligrosos. Al navegar va siempre a la red, y sin red muestra `sin-conexion.html`.
8. **Actualizaciones**: la versión nueva espera a que la persona pulse «Recargar»; nada se recarga solo en mitad de una votación. `netlify.toml` sirve `sw.js` y el manifiesto con `no-cache`.
9. **Instalar**: Chrome, Edge y Android con su diálogo (`beforeinstallprompt`); iPhone e iPad con instrucciones, porque Safari no tiene diálogo. Iconos generados desde SVG con `npm run iconos` (Edge vía playwright-core, sin dependencias nuevas).
10. **Pendiente, a propósito**:
    - **CAPTCHA (Cloudflare Turnstile)** en el alta. Supabase lo admite en **Authentication › Attack Protection**: hace falta la clave del sitio en la app y la secreta en Supabase. Por ahora basta con los límites de Supabase, que permiten pocos correos por hora.
    - **SMTP propio** (Resend, Brevo…): el servidor de pruebas de Supabase envía muy pocos correos y solo a los miembros del equipo del proyecto. Antes de abrir el alta al público, hay que configurarlo en **Authentication › Emails**.

### Arreglo: no se podía guardar el logo

Al quitar la lectura pública del bucket `logos` (revisión de esta mañana, punto 4), Storage dejó de poder subir con `upsert` y de borrar, porque ambas cosas necesitan SELECT. No lo detectó ninguna prueba. Migración `20261218130000_logos_lectura_propia.sql`: cada secretaría puede leer **solo la carpeta de su asociación**. Las URL públicas siguen funcionando porque el bucket es público, y nadie puede listar carpetas ajenas. `comprobar-supabase` sube, reemplaza y borra ahora un logo de prueba, y comprueba que no se puede subir a otra carpeta ni listar sin sesión.

## 2026-12-18 · Hito 18: mejoras para la hackathon

Migración `20261218140000_mejoras_hackathon.sql`.

1. **Modo ensayo con las reglas de verdad**: `simular_llegada`, `simular_delegacion`, `simular_voto` y `simular_peticion_palabra` hacen un paso cada vez (el navegador las llama cada 1 o 2 segundos). Así la sala y la proyección se mueven como en una asamblea real. Escriben en las mismas tablas y pasan por los mismos disparadores: las delegaciones usan `registrar_delegacion` (con su límite) y el voto sube `votos_emitidos` como `emitir_votos`. Solo funcionan si la asociación es de demostración y quien llama es su secretaría (`puede_ensayar`, comprobado en la base de datos). Los datos simulados llevan `simulado`/`simulada`, que activa el distintivo «MODO ENSAYO · DATOS SIMULADOS». `reiniciar_demo` lo borra todo.
2. **Reparto de votos verosímil**: 62 % sí, 24 % no, 14 % abstención, al azar por voto. Solo votan los simulados (y sus representados): los socios reales que se registren en el ensayo votan desde su móvil.
3. **Turno de palabra con estados, sin borrar**: `turnos_palabra` guarda pedido, hablando, terminado, retirado o saltado, con sus horas. Un índice único parcial impide más de una petición pendiente por socio. El socio solo pide y retira (con su token); la secretaría da, termina y salta. Al finalizar la asamblea los turnos quedan congelados (`proteger_turnos_finalizada`). El acta solo dice cuántos socios intervinieron: los nombres, si se quieren, los escribe la secretaría.
4. **Cronómetro calculado, no guardado**: la base de datos guarda `inicio_en` y cada pantalla calcula el tiempo con su reloj. Ámbar en el último minuto y naranja al pasarse. En la proyección solo el nombre de pila y el número.
5. **Animación sin librerías y accesible**: barras con transición CSS, cifras con `requestAnimationFrame` y confeti en un `<canvas>` propio (unas 40 líneas). Con `prefers-reduced-motion` se muestra el resultado final directamente. «Repetir animación» usa `BroadcastChannel`: funciona entre pestañas del mismo navegador, que es el caso normal (sala y proyección en el mismo portátil), sin tocar la base de datos.
6. **Canales de Realtime con nombre único**: con la sala, el modo ensayo y los turnos, dos componentes se suscribían a la misma tabla con el mismo nombre de canal y Supabase fallaba («cannot add postgres_changes callbacks … after subscribe()»). `nombreCanal()` añade un contador.
7. **Acta verificable**: `marcar_acta_definitiva` guarda la huella SHA-256 del texto normalizado (saltos de línea LF, sin espacios al final de línea ni líneas vacías al final), con `pgcrypto` del esquema `extensions`, y un código de 10 caracteres sin letras ni números ambiguos (sin 0, O, 1, I ni L). El navegador normaliza igual (`normalizarActa`, con test), y `comprobar-supabase` comprueba que las dos huellas coinciden. Un disparador impide cambiar la huella, el código o la fecha. Las definitivas anteriores recibieron su huella al aplicar la migración.
8. **Verificación pública sin datos personales**: `verificar_acta` (accesible sin sesión) devuelve solo el nombre de la asociación, el título y la fecha de la asamblea, la fecha del acta, la huella y si está rectificada (con el código de la rectificación). Nunca el texto, que contiene nombres. Quien tenga el texto puede pegarlo en `/verificar` y su navegador calcula la huella sin enviarlo a ningún sitio. El QR lleva la URL publicada (`URL_PUBLICA`), también en local, porque es la que debe funcionar en papel.

### Contraste AA en toda la app

Lighthouse marcaba textos grises (`text-tinta/50` y `/60`) por debajo de 4,5:1. Además, el verde, el naranja y el ámbar de marca no llegaban a 4,5:1 sobre crema en texto pequeño (el naranja CreaLu daba 3,1:1). Cambios:

- Todos los grises de texto suben a `text-tinta/70` (5:1 o más en los 5 temas).
- Cada tema tiene dos juegos de colores. `colores`, más oscuros, para fondo claro: cumplen 4,5:1 sobre crema, sobre blanco y sobre su propio fondo al 10 % (avisos). `vivos`, los de marca tal cual, para fondo oscuro: la clase `.fondo-oscuro` (cabeceras y proyección) los recupera, porque ahí los oscuros perderían contraste.
- Resultado en Lighthouse móvil: Accesibilidad 100 en la portada y en la entrada del socio.

## 2026-12-22 · Hito 19: delegar desde el móvil, censo permanente y convocatoria por email

Migración `20261222090000_delegacion_movil.sql`. Pedido tras ver el primer vídeo de la demo.

1. **Delegar desde el móvil, solo si los estatutos lo permiten**: `asociaciones.delegacion_movil` viene desactivado (algunos estatutos exigen la autorización firmada en papel) y la demo lo trae activado. El socio se identifica con su código sin quedar presente (`identificar_para_delegar`), busca representante y delega (`delegar_mi_voto`). Las reglas de siempre siguen en la base de datos: el límite de representados (con bloqueo de fila mientras se cuenta), nada de cadenas (quien delega no representa), nada de cambios con una votación abierta y anulación automática si el socio llega a la sala. Solo cuenta para el quórum con el representante presente.
2. **No exponer el censo**: la búsqueda pide al menos 3 caracteres (sin tildes ni mayúsculas, o el número de socio exacto), devuelve como mucho 5 socios con voto y limita a 30 búsquedas cada 10 minutos (`busquedas_delegacion`). Sin identificarse con un código no se puede buscar.
3. **Prueba de la autorización**: `delegaciones.origen` ('movil' o 'papel') y un evento con el texto exacto que aceptó el socio y la hora. La secretaría ve la etiqueta en Delegaciones.
4. **Un código, dos usos**: un código usado solo para delegar puede volver a usarse en otro móvil (por si cambia de teléfono), pero no uno ya presente en otro (`codigo_ya_usado`). La comprobación del código y del límite de intentos se sacó a `comprobar_codigo_socio`, interna, sin permiso de ejecución para nadie salvo `service_role`.
5. **Censo permanente que compara, no sustituye**: la página Socios importa el CSV comparando por número de socio (`compararConCenso`, con tests) y enseña altas, cambios y ausentes antes de guardar. Dar de baja a los ausentes es opcional, porque un CSV incompleto no debe borrar a nadie.
6. **Correo con Brevo, una sola cuenta para toda la app**: europeo, plan gratuito de 300 correos al día y una API que personaliza cada mensaje (`messageVersions` con nombre y código). La clave vive solo en Netlify (`BREVO_API_KEY`) y la usa la función `enviar-convocatoria`, que autentica a la secretaría con su propia sesión (la seguridad por filas decide qué puede leer). Remitente: `REMITENTE_EMAIL` con el nombre de la asociación. «Responder a»: la secretaría que envía (`remitenteCorreo`, con tests).
7. **La demo nunca envía**: con `es_demo`, o sin clave configurada, la función devuelve la vista previa del correo. Frenos propios: 2 envíos completos y 20 reenvíos por hora y asamblea, contados en `registro_eventos`.
8. **Privacidad**: Brevo entra como encargado del tratamiento en la información de privacidad y en las condiciones (`VERSION_CONDICIONES` = 2026-12-22).
9. **El QR de la pantalla grande no se corta**: con la votación, el resultado y el turno de palabra, la columna izquierda crecía, y el QR, centrado en vertical, se salía de la pantalla. Ahora la rejilla alinea arriba, el QR se queda fijo (`sticky`) y mide como mucho el 42 % del alto. El turno de palabra va arriba, con el cronómetro siempre a la vista.

10. **Convocar no es abrir el registro** (`20261222110000_registro_separado.sql`): hasta ahora «convocada» también significaba «registro abierto», así que para enviar la convocatoria había que abrir el registro y un socio podía marcarse presente desde casa. Nueva columna `asambleas.registro_abierto_en`: **Marcar como convocada** (Censo y códigos) permite enviar la convocatoria y delegar; **Abrir el registro** (Sala) la rellena, y solo entonces `registrar_asistencia` deja registrarse (`registro_no_abierto` si no). Las asambleas ya convocadas se migraron con el registro abierto. Lo detectó Lucía al probar el envío real.

### Problemas resueltos

- **Probar la función de Netlify en local sin `netlify dev`**: Node no entiende las importaciones sin extensión que sí entiende esbuild (el empaquetador de Netlify). El script del vídeo registra un `resolve` hook (`registerHooks`) que prueba `.ts` y `/index.ts`, y llama a la función real para la vista previa del correo.
- **Regla de seguridad con la clave**: Lucía la generó y la pegó directamente en Netlify. Nunca pasó por el chat, las capturas ni el repositorio.

## 2026-12-22 · Vídeo de la demo y entrega

1. **Grabar y montar sin ffmpeg**: `scripts/grabar-video.mjs` graba cuatro pantallas a la vez (secretaría, pantalla grande y dos móviles) con el *screencast* de Chromium y monta el MP4 en Edge con `<canvas>` y WebCodecs (H.264), con un *muxer* MP4 escrito a mano. Así no hace falta instalar nada.
2. **Problema: fotogramas grises** al revisar el MP4 en un `<video>` sin pantalla. Era un artefacto de la reproducción: decodificar con `VideoDecoder` demostró que el archivo estaba bien.
3. **Problema: WebCodecs exige un contexto seguro**: el montaje se sirve en `localhost:59999` (interceptado por Playwright), no en un dominio inventado.
4. **Segunda versión, más clara**, tras ver la primera: escena del código (tarjeta y email), delegación desde el móvil paso a paso, el acta explicada («se escribe con lo registrado; no graba la sesión») y el QR siempre entero, arreglado en la propia app (ver hito 19).
5. **Entrega**: README final con arquitectura (Mermaid), migraciones en orden y variables de entorno; pruebas por hito en `docs/PRUEBAS.md`; memoria para el jurado en `docs/DOCUMENTACION_FINAL.md` y PDF; escaneo de secretos en todo el historial de git; etiqueta `v1.0.0`.
6. **Primera prueba real del correo (v1.0.1 y v1.0.2)**: tres fallos de configuración, ninguno de código.
   - Brevo bloquea por defecto las IP desconocidas, y Netlify envía desde IP que cambian: se desactivó el bloqueo para claves API.
   - `REMITENTE_EMAIL` tenía una errata. Brevo acepta el encargo y lo rechaza un segundo después, así que la app decía «enviado»: se ve en Brevo › Transaccional › Registros.
   - La clave API se pegó por error en un chat: se borró y se generó otra al momento.
   - Decisión: la función ya no se traga el error. `explicarErrorBrevo` traduce el estado y el mensaje de Brevo a una causa concreta (IP, clave, remitente, cuenta), y la función lo anota en el registro de Netlify, nunca la clave.
7. **Recuperar la contraseña**: esos correos los envía Supabase Auth, no la app. El correo de serie de Supabase es de pruebas (unos 2 por hora), así que en producción se conecta Supabase al SMTP de Brevo, con una clave **SMTP** distinta de la clave API. Documentado en el README y en el capítulo 23 del manual.
8. **Vídeo regrabado** (2:37) con el paso «Marcar como convocada» antes de enviar la convocatoria, y **música de fondo original generada por código** (`scripts/musica-fondo.mjs`, 92 BPM, mezclada a -20 LUFS) para no depender de pistas con licencias dudosas. Se entrega también sin música. Etiqueta `v1.0.2`.
