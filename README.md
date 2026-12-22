# Asamblea en vivo

App web para que las asociaciones pequeñas (clubes, AMPAs, asociaciones vecinales) celebren sus asambleas sin contar votos a mano: registro de asistentes por QR, quórum en tiempo real, votación desde el móvil y borrador del acta al terminar.

Proyecto de hackathon del máster. **Todos los datos son ficticios.**

**App publicada**: <https://asamblea-en-vivo.netlify.app>

## Estado

| Hito | Descripción | Estado |
| --- | --- | --- |
| 1 | Esqueleto del proyecto e identidad visual | Hecho |
| 2 | Motor de reglas (quórum y mayorías) con tests | Hecho |
| 3 | Base de datos en Supabase y datos ficticios | Hecho |
| 4 | Inicio de sesión de la secretaría y configuración | Hecho |
| 5 | Despliegue en Netlify | Hecho |
| 6 | Crear asamblea y orden del día | Hecho |
| 7 | Importar censo desde CSV, códigos personales y tarjetas | Hecho |
| 8 | QR de la sala y entrada del socio con código | Hecho |
| 9 | Panel de quórum en tiempo real y segunda convocatoria | Hecho |
| 10 | Voto delegado con límite | Hecho |
| 11 | Votación en vivo | Hecho |
| 12 | Acta automática y PDF | Hecho |
| 13 | Historial | Hecho |
| 14 | Acta redactada con IA (opcional) | Hecho |
| 15 | Pulido para la demo | Hecho |
| 16 | Personalización por asociación: logo y temática | Hecho |
| 17 | Alta autónoma de asociaciones y app instalable | Hecho |
| 18 | Modo ensayo, turno de palabra, resultados animados y acta verificable con QR | Hecho |
| 19 | Delegar el voto desde el móvil, censo permanente (página Socios) y convocatoria por email | Hecho |

## Arquitectura

- **Frontend**: React + Vite + TypeScript + Tailwind CSS, una sola app con tres zonas:
  - `/admin` consola de la secretaría (escritorio).
    - `/admin/entrar` inicio de sesión de la secretaría.
    - `/admin/configuracion` reglas de la asociación (quórum, delegaciones y plazos).
    - `/admin/asambleas/nueva` crear una asamblea con su orden del día.
    - `/admin/asambleas/:id` ver y editar una asamblea (mientras esté en borrador o convocada).
    - `/admin/asambleas/:id/censo` importar el censo desde CSV (con validación) y generar los códigos personales.
    - `/admin/asambleas/:id/tarjetas` tarjetas imprimibles con el código de cada socio.
    - `/admin/asambleas/:id/sala` abrir el registro, proyectar el QR y ver la asistencia en directo.
    - `/admin/asambleas/:id/delegaciones` registrar y anular delegaciones de voto, con el límite por representante.
    - `/admin/asambleas/:id/acta` borrador del acta generado con los datos de la sesión, edición, PDF, definitiva y rectificación.
    - `/admin/historial` asambleas finalizadas con sus acuerdos, la asistencia y el estado del acta; filtro por año y búsqueda por título.
  - `/proyectar/:asambleaId` pantalla grande con el QR y el contador de asistentes (solo con sesión de secretaría).
  - `/a/:token` entrada del socio desde el QR, con su código personal (móvil, sin cuenta).
- **Backend**: Supabase (Postgres, Auth, RLS y Realtime), en la región Central EU (Frankfurt). El SQL está versionado en `supabase/`. Las operaciones críticas (registrar asistencia, delegar, votar, cerrar votación) serán funciones SQL para que no se puedan saltar desde el navegador.
- **Motor de reglas**: TypeScript puro en `src/reglas/` (quórum, mayorías, delegaciones y plazos de convocatoria), con tests de Vitest. No depende de React ni de Supabase, así se puede probar solo.
- **Despliegue**: Netlify, sitio `asamblea-en-vivo` (plan Free). `netlify.toml` define la compilación y la redirección de todas las rutas a `index.html`.

El plan completo y las decisiones están en [DECISIONES.md](DECISIONES.md).

## Manual paso a paso

En [docs/manual](docs/manual/README.md) hay una guía educativa, con capturas, de todo lo que se ha hecho: herramientas, comandos, el código de cada archivo explicado y los problemas que se resolvieron. Sirve para rehacer el proyecto desde cero.

## Cómo ejecutarla

Requisitos: Node.js 20.6 o superior y un proyecto de Supabase.

```bash
npm install
cp .env.example .env   # y rellena la URL y las claves de Supabase
npm run dev            # abre http://localhost:5173
```

En `.env` van tres valores, que salen de Supabase › Project Settings › API Keys (la URL está en la portada del proyecto):

| Variable | Qué es | ¿Llega al navegador? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Dirección del proyecto (`https://….supabase.co`) | Sí |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave publicable (`sb_publishable_…`) | Sí, es pública por diseño |
| `SUPABASE_SECRET_KEY` | Clave secreta (`sb_secret_…`), solo para los scripts | No. Nunca con prefijo `VITE_` |

Para activar la redacción opcional con IA, consulta el [hito 14](docs/manual/17-hito-14.md). Configura los secretos
`IA_API_KEY`, `IA_API_URL` e `IA_MODELO` solo en Netlify y activa `VITE_IA_ACTIVA=1`. La clave de IA nunca llega al navegador.

### Preparar la base de datos (una vez por proyecto)

1. En Supabase › **SQL Editor** › **New query**, pega el contenido de `supabase/migrations/20261216000000_esquema_inicial.sql` y pulsa **Run**. Debe responder «Success. No rows returned».
2. En otra consulta, pega `supabase/migrations/20261216000100_permisos.sql` y pulsa **Run**. Da a los roles de la API los permisos sobre las tablas (sin ellos, todo responde «permission denied»).
3. En otra consulta, pega `supabase/seed.sql` y pulsa **Run**. Si avisa de una «destructive operation», es normal (el archivo borra la asociación de ejemplo para poder repetirse): confirma con **Run query**. En **Table Editor** deben verse 10 tablas, y `socios` con 20 filas.
4. En otra consulta, pega `supabase/migrations/20261217000000_entrada_socio.sql` y pulsa **Run** (funciones de entrada del socio, hito 8).
5. En otra consulta, pega `supabase/migrations/20261217010000_quorum.sql` y pulsa **Run** (quórum, constituir la asamblea y segunda convocatoria, hito 9).
6. En otra consulta, pega `supabase/migrations/20261217020000_delegaciones.sql` y pulsa **Run** (delegaciones de voto con límite, hito 10). Si avisa de una «destructive operation» es por el cambio de una política de seguridad: confirma con **Run query**.
7. En otra consulta, pega `supabase/migrations/20261217030000_votacion.sql` y pulsa **Run** (votación en vivo, hito 11). También avisa de una «destructive operation» (cambia la política de lectura de votos): confirma con **Run query**.
8. En otra consulta, pega `supabase/migrations/20261217040000_acta.sql` y pulsa **Run** (finalizar la asamblea y acta, hito 12).
9. En otra consulta, pega `supabase/migrations/20261217120000_marca_asociacion.sql` y pulsa **Run** (tema y logo de cada asociación, hito 16). Avisa de una «destructive operation» porque vuelve a crear `info_asamblea_por_token`: confirma con **Run query**.
10. En otra consulta, pega `supabase/migrations/20261218090000_privacidad_y_pulido.sql` y pulsa **Run** (límite de la IA, exportar y anonimizar socios, reiniciar la demo). También avisa de una «destructive operation» (quita una política de los logos): confirma con **Run query**.
11. En otra consulta, pega `supabase/migrations/20261218120000_alta_asociaciones.sql` y pulsa **Run** (alta autónoma de asociaciones, hito 17). Si al repetirla dice `relation "aceptaciones_condiciones" already exists`, es que ya estaba aplicada: no hace falta nada más. Después, en otra consulta, pega `supabase/migrations/20261218130000_logos_lectura_propia.sql` y pulsa **Run** (permite a cada secretaría guardar el logo de su asociación). Por último, pega `supabase/migrations/20261218140000_mejoras_hackathon.sql` y pulsa **Run** (modo ensayo, turno de palabra y acta verificable, hito 18).
12. En **Authentication › Sign In / Providers**, activa **Allow anonymous sign-ins** y guarda. En **Email**, deja activado **Confirm email**.
13. En **Authentication › Rate Limits**, sube **Rate limit for anonymous users** de 30 a **200** por hora y guarda (en la sala todos los móviles comparten la IP del wifi).
14. En **Authentication › URL Configuration**, pon como **Site URL** la dirección publicada (`https://asamblea-en-vivo.netlify.app`) y añade en **Redirect URLs** `https://asamblea-en-vivo.netlify.app/**` y `http://localhost:5173/**`. Así los enlaces de confirmación y de recuperar la contraseña vuelven a la app.
15. Con el `.env` completo:

```bash
npm run crear-cuenta-demo    # crea la cuenta de prueba de la secretaría
npm run comprobar-supabase   # comprueba datos y reglas de seguridad
```

Otros comandos:

```bash
npm run build    # compila para producción en dist/
npm run lint     # revisa el código con oxlint
npm test         # ejecuta los tests una vez
npm run test:watch  # repite los tests al guardar cambios
npm run capturas # con la app arrancada, regenera las capturas del manual
npm run iconos   # regenera los iconos PNG de la app instalable desde public/iconos/*.svg
```

## Cuentas de prueba

| Rol | Correo | Contraseña | Asociación |
| --- | --- | --- | --- |
| Secretaría | secretaria@example.com | Demo-Asamblea-2026 | Asociación Vecinal El Olivar (ficticia) |

Los socios no tienen cuenta: entran con el QR y un código personal que se genera en cada asamblea.

Una asociación nueva no necesita esta cuenta ni ningún script: la secretaría se da de alta sola en `/alta` (hito 17).

## Probar el hito 4

Con `npm run dev` en marcha:

1. Abre http://localhost:5173/admin sin sesión: te lleva a `/admin/entrar`.
2. Con una contraseña incorrecta sale «El email o la contraseña no son correctos.».
3. Entra con la cuenta de prueba: verás «Hola, Carmen Ibarra (secretaría de prueba)», la asociación ficticia y sus reglas (1/3, 1 persona, hasta 2, 15 días, 30 minutos).
4. En **Configuración**, el recuadro verde dice que con 17 socios con derecho a voto harían falta 6 personas. Cambia las delegaciones a 3 y guarda: «Reglas guardadas.». En Inicio pone «Hasta 3», también después de recargar (F5).
5. Con 10 días de antelación aparece el aviso ámbar «Revisa los estatutos». Con quórum 4/3, al guardar sale un error en naranja y no se guarda.
6. Pulsa «Volver a los valores de la ley» y guarda para dejar la demo como estaba.
7. **Cerrar sesión** te devuelve a `/admin/entrar` y `/admin` deja de ser accesible.

## Publicar una nueva versión

La primera vez hay que iniciar sesión en Netlify y enlazar la carpeta (ver el capítulo 8 del manual). Después, cada vez:

```powershell
npm run build
npx netlify-cli@latest deploy --prod --dir dist
```

`npm run build` usa las variables `VITE_` del `.env` del ordenador; la clave secreta nunca entra en `dist`.

## Probar el hito 5

1. Abre <https://asamblea-en-vivo.netlify.app>: carga la portada con los colores de CreaLu.
2. Abre `/admin`: te lleva a `/admin/entrar`, sin el aviso «Solo en desarrollo» ni el de «Falta configurar Supabase».
3. Entra con la cuenta de prueba: «Hola, Carmen Ibarra (secretaría de prueba)».
4. Ve a **Configuración** y pulsa F5: la página vuelve a cargar (no sale un 404 de Netlify). No cambies ninguna regla.
5. **Cerrar sesión** te devuelve a `/admin/entrar`.
6. Una dirección inventada (`/ruta-inexistente`) muestra «Página no encontrada» de la app.

## Probar el hito 6

Con `npm run dev` y la cuenta de prueba:

1. En Inicio, «Mis asambleas» muestra «Asamblea General Ordinaria 2027» (sábado, 20 de febrero de 2027, 18:00 h, Borrador) y el botón **+ Nueva asamblea**.
2. Al abrirla salen sus datos y los 4 puntos: el 3 (estatutos) con mayoría cualificada y el 4 (ruegos y preguntas) sin «Se vota». Aparece el aviso de anotar la fecha de envío.
3. **+ Nueva asamblea**: rellena título, fecha y puntos. Al elegir la materia «Modificación de estatutos», la mayoría cambia sola a Cualificada. Con la 2.ª convocatoria a menos de 30 minutos sale un error; con una fecha de envío de menos de 15 días, un aviso. **Crear asamblea** → «Asamblea creada.».
4. Sube un punto con la flecha, pulsa **Guardar cambios** («Cambios guardados.») y F5: el orden se mantiene.
5. «Mis asambleas» muestra las dos.

## Probar el hito 7

CSV de ejemplo con datos ficticios en `public/ejemplos/`: `censo-ejemplo.csv` (22 socios, 19 con voto) y `censo-con-errores.csv` (5 líneas con errores). En la web también se pueden descargar desde «Descargar un ejemplo».

1. Abre la «Asamblea Extraordinaria de prueba (ficticia)» y pulsa **Censo y códigos personales →**.
2. Sube `censo-con-errores.csv`: salen 5 líneas con errores y el botón de importar está desactivado.
3. Sube `censo-ejemplo.csv`: 22 socios, 19 con voto, 0 errores. **Importar 22 socios y generar códigos** → tabla con 22 códigos de 6 caracteres («ABC 234», sin 0, O, 1, I ni L).
4. Vuelve a importar: la propia página pide confirmación. **Cancelar**. Prueba **Usar el censo guardado** y confirma: los códigos cambian.
5. **Imprimir tarjetas con los códigos**: una tarjeta por socio.

## Probar el hito 8

Hace falta la migración `20261217000000_entrada_socio.sql` y los dos ajustes de Supabase (pasos 4, 12 y 13 de «Preparar la base de datos»). Arranca con `npm run dev -- --host`: **http://localhost:5173** hace de ordenador de la secretaría y **http://127.0.0.1:5173** de móvil del socio (es otro origen, así que no comparte la sesión).

1. En la asamblea de prueba, **Sala, QR y asistencia →** › **Abrir el registro de asistencia**: pasa a Convocada.
2. **Abrir la pantalla para proyectar ↗**: QR grande, «0 de 22 registrados» y la dirección `/a/TOKEN`.
3. Esa dirección en localhost (con sesión de secretaría) avisa de que hay una sesión de secretaría abierta.
4. En 127.0.0.1: `ABC230` dice que el código no lleva «0»; `AAAAAA` dice «Te quedan 4 intentos».
5. El código del socio 001 (de la tabla del censo), en minúsculas y con espacio: «Hola, Ana Robles Prieto». Al recargar, sigue registrada.
6. La sala y la pantalla proyectada pasan a 1 de 22 sin recargar.
7. **Liberar código** (dos clics) devuelve a Ana a «No ha llegado»; en 127.0.0.1 vuelve a pedir el código.

## Probar el hito 9

Hace falta la migración `20261217010000_quorum.sql` (paso 5 de «Preparar la base de datos»). Para no esperar a la fecha real, en la asamblea de prueba pon **Fecha** = hoy, **1.ª convocatoria** = hace 25 minutos y **2.ª convocatoria** = dentro de 5 minutos, y guarda.

1. **Sala, QR y asistencia →**: el panel dice «Quórum · primera convocatoria», «1 de 7 necesarios» (un tercio de 19 con voto) y «Faltan 6…». Los dos botones están desactivados y avisa de a qué hora se podrá pasar a segunda.
2. **Abrir la pantalla para proyectar ↗**: el mismo panel, en grande, junto al QR.
3. Registra a dos socios más (desde 127.0.0.1 con sus códigos): la sala y la pantalla pasan a 3 de 7 sin recargar.
4. Llegada la hora de la 2.ª, **Pasar a segunda convocatoria**: «3 de 1 necesarios», «Hay quórum en segunda convocatoria». La pantalla proyectada cambia sola.
5. **Constituir e iniciar la asamblea**: estado En curso y «Asamblea constituida en segunda convocatoria a las HH:MM», también en la pantalla.
6. En `registro_eventos` quedan `segunda_convocatoria` (con el quórum que había en primera) y `asamblea_iniciada` (con la foto del quórum).

## Probar el hito 10

Hace falta la migración `20261217020000_delegaciones.sql` (paso 6 de «Preparar la base de datos») y la asamblea de prueba en curso, con varios socios presentes (hito 9).

1. En la sala, **Delegaciones de voto →**. El texto dice el límite de la asociación (2 por defecto). En «Le representa» solo salen los presentes con voto, con su cuenta (0/2).
2. Elige un ausente y un representante y pulsa **Registrar delegación** sin marcar la casilla: pide la autorización por escrito. Márcala, escribe una nota y registra: «Registrada: … representa a …».
3. Llena a un representante hasta 2/2 e intenta uno más: «El representante ya alcanza el límite de 2 representados.» y el botón se desactiva.
4. La barra de quórum de la sala y de la pantalla proyectada suma los representados sin recargar.
5. En el móvil del representante (127.0.0.1) aparece «Representas a N socios» con sus nombres, sin recargar.
6. **Anular** (dos clics) quita la delegación de la lista, de la barra y del móvil.
7. Si un socio que delegó se registra en la sala, su delegación desaparece sola.
8. En `registro_eventos` quedan `delegacion_registrada` (con la nota) y `delegacion_anulada` (con el motivo).

## Probar el hito 11

Hace falta la migración `20261217030000_votacion.sql` (paso 7 de «Preparar la base de datos») y la asamblea de prueba en curso, con socios presentes y alguna delegación (hitos 9 y 10). Recarga una vez las pantallas que tuvieras abiertas.

1. En la sala aparece «Orden del día y votaciones». **Abrir votación** en el punto 1: la sala y la pantalla proyectada dicen «Han votado 0 de N», y el móvil del socio muestra los botones Sí, No y Abstención sin recargar. Los demás botones de abrir quedan desactivados; «Ruegos y preguntas» no tiene botón.
2. En el móvil de un representante: «Tu voto contará por ti y por 1 representado». **Sí** › **Continuar** › revisa › **Confirmar voto**: «Voto registrado». El contador sube en la sala y en la proyección.
3. Con «Votar distinto por cada uno» se elige una opción por persona.
4. Con la votación abierta, la página de delegaciones dice «Hay una votación abierta…» al registrar o anular.
5. **Cerrar votación** (dos clics): sala, proyección y móviles muestran Sí/No/Abstención, APROBADO o RECHAZADO y la explicación.
6. En un punto de mayoría cualificada, 3 síes de 6 presentes y representados es RECHAZADO (hacen falta 4).

## Probar el hito 12

Hace falta la migración `20261217040000_acta.sql` (paso 8 de «Preparar la base de datos») y una asamblea en curso con algún punto votado (hito 11).

1. Antes de finalizar, la página del acta (`/admin/asambleas/:id/acta`) dice que el acta se redacta cuando la asamblea ha finalizado.
2. Con una votación abierta, **Finalizar la asamblea** (dos clics) responde «Hay una votación abierta: ciérrala antes de finalizar.».
3. Cerrada la votación, **Finalizar la asamblea** (dos clics): la sala pasa a **Finalizada** con el botón **Ir al acta →**. Los códigos personales y el vínculo con los móviles se borran, y el móvil del socio dice «Esta asamblea ya ha terminado.».
4. **Generar el borrador del acta**: sale con los datos de la sesión, los asistentes y representados, el quórum, el orden del día y el resultado de cada votación. Las partes «[Completa aquí…]» van resaltadas.
5. **Marcar como definitiva** con partes pendientes da un aviso. Complétalas, **Guardar** y **Marcar como definitiva** (dos clics): queda **Definitiva**, sin editor.
6. **Descargar PDF** › «Guardar como PDF»: solo sale el acta, en A4, sin menús ni botones. Hay un ejemplo en `docs/manual/img/hito12-acta-ejemplo.pdf`.
7. **Crear una rectificación** (dos clics): aparece un borrador nuevo con la nota de rectificación, y la definitiva pasa a «Versiones anteriores».

## Probar el hito 13

No hace falta ninguna migración. Necesitas alguna asamblea finalizada (hito 12).

1. En el inicio, «Mis asambleas» muestra solo las que no han terminado y enlaza al Historial. El menú tiene **Historial**.
2. **Historial**: cada asamblea finalizada aparece con su fecha, su tipo, la convocatoria, los acuerdos («2 aprobados · 1 rechazado»), la asistencia al cerrar y el estado del acta. Los números coinciden con los del acta.
3. El filtro **Año** y la búsqueda por título no distinguen tildes ni mayúsculas: «extraordinaria» y «EXTRAORDINÁRIA» encuentran lo mismo.
4. **Ver acta →** abre el acta. Si se completa una rectificación y se marca como definitiva, la etiqueta pasa a «Acta rectificada». Las asambleas sin acta o con el acta en borrador salen en el aviso «Hay N asambleas con el acta sin terminar».

## Probar el hito 14

No hace falta ninguna migración propia, pero sí la del paso 10 (límite de uso). Para ver el bloque de IA, pon `VITE_IA_ACTIVA=1` en `.env` y reinicia `npm run dev`. La función de Netlify solo responde con `npx --yes netlify-cli@latest dev` o en la web publicada; las variables privadas se explican en el [capítulo 17 del manual](docs/manual/17-hito-14.md).

1. Sin `VITE_IA_ACTIVA=1`, el acta no muestra nada de IA.
2. Con ella, el borrador muestra **Redactar deliberaciones con IA (opcional)** con un campo de notas **por cada punto cuya deliberación sigue pendiente**. Si escribes a mano la deliberación de un punto, su campo desaparece.
3. Sin las variables privadas en Netlify, al pulsar **Completar deliberaciones con IA** sale «El servicio de IA no está configurado.».
4. Con el proveedor configurado, cada texto va a la línea «*Deliberaciones:*» de su punto. Las marcas de **Presidencia** y **Secretaría** no se tocan.
5. La undécima petición en una hora para la misma asamblea responde «Has usado la IA 10 veces en la última hora…».

## Probar el hito 15 y el pulido final

Hace falta la migración del paso 10.

1. **Votación nominal**: en el editor de la asamblea, cada punto que se vota tiene la casilla **Votación nominal** (desmarcada = secreta, por defecto).
2. **Plurales**: con un solo socio, el acta dice «1 socio presente y 1 representado», «1 voto en contra», «1 abstención» y «2 en total»; el historial, «1 presente».
3. **Accesibilidad**: con el tabulador, la primera parada de la portada, la secretaría, la entrada del socio, la proyección y la privacidad es «Saltar al contenido».
4. **Privacidad**: el pie de la portada y de la secretaría enlaza a `/privacidad`. La entrada del socio muestra un aviso breve con el nombre de la asociación y «Más información».
5. **Derechos de los socios**: en **Censo y códigos**, cada socio tiene **Exportar sus datos** (descarga `datos-socio-NNN-fecha.json` con su ficha, asistencias, delegaciones y votos nominales) y **Anonimizar** (dos clics). Tras anonimizar sale como «Socio anonimizado NNN», sin email y dado de baja; las actas definitivas no cambian. Con la asamblea en curso responde que hay que esperar a que termine.
6. **Reiniciar demostración**: solo en la asociación de ejemplo, al final de **Configuración** (dos clics). Borra sus asambleas y deja el censo de 20 socios y la asamblea de 2027 como en `seed.sql`. En una asociación real el botón no aparece y la función responde `sin_permiso`.
7. **Guion**: [docs/guion-demo.md](docs/guion-demo.md), 5 minutos con portátil y móvil.

## Probar el hito 16

Hace falta la migración del paso 9.

1. **Configuración › Identidad**: elige un tema (CreaLu, Bosque, Océano, Uva o Coral). La app cambia de color al momento.
2. Sube un logo PNG, JPG o WebP de menos de 2 MB. Un SVG o un archivo de más de 2 MB da un error. Sin logo, la vista previa dice «Sin logo propio» (y la cabecera usa la marca de Asamblea en vivo).
3. **Guardar identidad**: el logo y el tema salen en la cabecera de la secretaría, en la entrada del socio y en la proyección.

## Probar el hito 17

Hace falta la migración del paso 11 y la configuración del paso 14. Para la confirmación basta un email real tuyo: Supabase envía el correo con su servidor de pruebas (pocos correos por hora). Para asociaciones reales, configura un SMTP propio en **Authentication › Emails › SMTP Settings**.

1. **Entrar** (`/admin/entrar`) tiene ahora «¿Olvidaste tu contraseña?» y «¿Tu asociación aún no usa la app? Date de alta».
2. **Alta** (`/alta`): nombre, email, contraseña (al menos 10 caracteres, con medidor de seguridad) y la casilla de las condiciones, que enlaza a `/condiciones` y `/privacidad`. Sin la casilla no deja seguir. Al enviar: «Revisa tu correo». No revela si el email ya tenía cuenta.
3. El enlace del correo lleva a **Bienvenida** (`/admin/bienvenida`): se escribe el nombre de la asociación y **Crear mi asociación**. La base de datos comprueba que el email está confirmado, que la cuenta no tiene ya asociación y el nombre, y guarda la aceptación de las condiciones con su versión.
4. **Primeros pasos** (`/admin/primeros-pasos`, y resumido en el inicio): Identidad, Reglas, Primera asamblea y Censo, cada uno con su botón. Se marcan solos: el logo o un tema distinto de CreaLu; abrir **Configuración**; crear una asamblea; tener socios en el censo. En la asociación de demostración no se muestra en el inicio.
5. **Recuperar la contraseña**: `/recuperar-contrasena` envía un enlace que lleva a `/nueva-contrasena`.
6. **App instalable** (solo en la web publicada, con HTTPS): en Chrome o Edge aparece **Instalar la app** en la cabecera de la secretaría; en iPhone, el mismo botón explica «Compartir › Añadir a pantalla de inicio». Instalada, abre en `/admin` en su propia ventana y el botón desaparece.
7. **Sin conexión**: con el modo avión, la app muestra «Sin conexión» (pantalla propia al navegar y aviso naranja dentro de la app). El service worker guarda solo la estructura de la app; nunca las respuestas de Supabase ni de la función de IA.
8. **Versión nueva**: tras publicar, las pantallas abiertas muestran «Hay una versión nueva · Recargar».

Para probar el service worker en local: `npm run build` y `npx vite preview` (en `npm run dev` no se registra).

## Probar el hito 18

Hace falta la última migración del paso 11. Todo se prueba con la asociación de demostración.

1. **Modo ensayo**: en la **Sala** de una asamblea con el registro abierto aparece **Modo ensayo › Mostrar** (solo si la asociación es de demostración; lo comprueba la base de datos). **Simular llegadas** (cuántos), **Simular delegaciones**, **Simular votos** (con una votación abierta) y **Simular peticiones de palabra** hacen los pasos uno a uno, cada 1 o 2 segundos, con las mismas reglas que los móviles. La sala y la proyección muestran «MODO ENSAYO · DATOS SIMULADOS». **Configuración › Reiniciar demostración** lo borra todo.
2. **Turno de palabra**: el socio pulsa **✋ Pedir la palabra** en su móvil y ve su puesto en la cola; puede **Retirar mi petición**. En la sala: **Dar la palabra**, **Saltar** y **Terminar intervención**, con cronómetro. En la proyección: nombre de pila y número, cronómetro (ámbar en el último minuto, naranja al pasarse) y los tres siguientes. Los minutos se cambian en **Configuración › Turno de palabra** (por defecto 3). El acta dice cuántos socios intervinieron, sin nombres.
3. **Resultados animados**: al cerrar una votación, en la proyección las barras crecen, las cifras cuentan y aparece el sello **APROBADO** (con confeti) o **RECHAZADO**. **Repetir animación del resultado en la pantalla** (en la sala) la repite si la proyección está abierta en el mismo navegador. Con «reducir movimiento» activado en el sistema, el resultado sale directamente.
4. **Acta con QR**: al marcar un acta como definitiva se guarda su huella SHA-256 y un código de 10 caracteres. El PDF lleva al pie un QR a `/verificar/CÓDIGO`, el código y el principio de la huella. Los borradores imprimen «BORRADOR, sin validez».
5. **Verificar** (`/verificar`, sin sesión): con el código muestra «Acta auténtica», la asociación, la asamblea y las fechas, pero nunca el texto. Si se pega el texto del acta, el navegador calcula su huella y dice si coincide.

## Probar el hito 19

Hace falta la migración `20261222090000_delegacion_movil.sql`.

1. **Delegar desde el móvil**: actívalo en **Configuración › Delegar el voto desde el móvil** (en la demostración ya viene activado). En la página de la asamblea (`/a/…`, la del QR) el socio pulsa **No puedo ir: delegar mi voto**, escribe su código, busca al representante (mínimo 3 letras, como mucho 5 resultados) y acepta «Autorizo a … a representarme…». Queda registrado con fecha y hora. El representante ve **Representas a …** y su voto cuenta por los dos en cuanto llega a la sala. El socio puede anularla hasta que empiece la asamblea; si al final va y se registra, se anula sola. En **Delegaciones**, la secretaría ve si cada una vino **desde el móvil** o **en papel**.
2. **Socios** (menú de la secretaría): alta, edición, baja y vuelta de baja, anonimizar, buscar y descargar el censo en CSV. **Importar un CSV** actualiza por número de socio (no sustituye) y enseña antes una vista previa: altas, cambios y quién no está en el archivo (darles de baja es opcional).
3. **Convocatoria por email**: en **Censo y códigos**, con la asamblea convocada, **Enviar la convocatoria** manda a cada socio con email la fecha, el lugar, el orden del día, su código y el enlace; **Reenviar código** lo hace con uno solo. En la asociación de demostración, o sin clave, no se envía nada: se enseña el correo con el aviso «Modo demostración: no se envía». Para enviar de verdad, en Netlify › Environment variables: `BREVO_API_KEY` (clave de API de Brevo) y `REMITENTE_EMAIL` (un remitente verificado en Brevo). En local, la función solo funciona con `npx netlify dev`.

## Próxima versión: grabar la sesión y redactar el acta con la transcripción

Un botón **Grabar sesión** en la sala (móvil u ordenador) grabaría solo audio, en trozos de 2 minutos, y cada trozo se transcribiría con IA mientras la asamblea sigue. Como la app sabe a qué hora empezó cada punto y cada votación, repartiría la transcripción por puntos del orden del día, y la IA rellenaría las «Deliberaciones» del borrador. Los datos exactos (asistentes, delegaciones, votos, mayorías) seguirían saliendo de la base de datos, no de la grabación.

Requisitos antes de construirlo:

- **Aviso a los asistentes**: la voz es un dato personal. Un aviso visible en la pantalla grande y en los móviles («Esta sesión se graba para redactar el acta») y una línea en la información de privacidad, con la base jurídica (interés legítimo de la asociación en documentar la asamblea, art. 6.1.f RGPD, o lo que digan sus estatutos).
- **Borrado del audio y de la transcripción** al marcar el acta como definitiva: el acta es lo que se conserva.
- **Encargado del tratamiento**: el proveedor de transcripción (por ejemplo OpenAI, Whisper o gpt-4o-transcribe) en el contrato de encargado y en la lista de subencargados de las condiciones.
- **Transferencia internacional**: si el proveedor está en EE. UU., con las garantías del art. 46 RGPD o el Marco de Privacidad de Datos UE-EE. UU.; o un proveedor con servidores en la UE.
- **Coste aproximado**: unos 0,006 € por minuto de audio, unos 0,40 € por asamblea de una hora, más la redacción del acta (céntimos).

### Correo a escala

Hoy hay **una sola cuenta de Brevo para toda la app**: la configura quien despliega la app (no cada asociación). Cada correo sale del remitente verificado (`REMITENTE_EMAIL`) con el **nombre de la asociación**, y «responder a» lleva el email de la secretaría que lo envía, así que las respuestas de los socios le llegan a ella. El plan gratuito de Brevo permite **300 correos al día entre todas las asociaciones juntas**: suficiente para empezar. Con más asociaciones hará falta un plan de pago y un **dominio propio verificado** (SPF y DKIM) como remitente, para que los correos no acaben en spam.

## Base de datos

| Tabla | Qué guarda |
| --- | --- |
| `asociaciones` | Cada asociación y sus reglas (quórum, delegaciones, plazos), configurables según sus estatutos. |
| `perfiles_secretaria` | Qué usuarios son secretaría de qué asociación. |
| `socios` | Censo maestro: número, nombre, apellidos, correo y derecho a voto. Sin DNI, teléfono ni dirección. |
| `asambleas` | Cada asamblea: fecha, horas de primera y segunda convocatoria, estado y código del QR. |
| `puntos_orden` | Orden del día, con la mayoría que exige cada punto y su resultado al cerrar la votación. |
| `participantes` | Foto del censo para una asamblea: quién tenía derecho a voto, si está presente y su código personal. |
| `delegaciones` | Quién representa a quién en una asamblea, y si se autorizó desde el móvil o en papel. |
| `votos` | Votos emitidos. En votación secreta, al cerrar se borra la opción y solo queda constancia de que votó. |
| `actas` | Libro de actas. Un acta definitiva no se puede modificar: se rectifica con otra. |
| `registro_eventos` | Lo que ocurre durante la sesión, para justificar el acta. |
| `turnos_palabra` | Quién pide la palabra y cuándo habla. Cada turno cambia de estado (pedido, hablando, terminado, retirado, saltado); nunca se borra. |
| `aceptaciones_condiciones` | Qué versión de las condiciones aceptó cada cuenta de secretaría y cuándo. |
| `busquedas_delegacion` | Cuántas búsquedas de representante hace cada móvil, para el límite de 30 cada 10 minutos. Sin acceso directo desde la app. |
| `usos_ia` | Cuántas veces se ha usado la IA por asamblea, para el límite de 10 por hora. Sin acceso directo desde la app. |

Todas las tablas tienen seguridad por filas (RLS): sin sesión no se ve nada, la secretaría solo ve su asociación y cada socio solo su fila.

## Privacidad

- Solo datos ficticios en el repositorio y en la demo.
- **Condiciones de uso** (`/condiciones`): también plantilla, con el contrato de encargado del tratamiento (art. 28 RGPD), los subencargados (Supabase en la UE, Netlify, Brevo para los correos y la IA opcional), las medidas de seguridad y la devolución y borrado de datos. Cada aceptación se guarda con la versión (`VERSION_CONDICIONES` en `src/lib/alta.ts`); si cambia el texto, sube la versión.
- **Página de privacidad** (`/privacidad`): es una **plantilla**. Antes de usar la app con socios reales, la asociación debe completar las partes «[Completa aquí…]» (nombre, CIF, dirección, email de contacto y plazo de conservación de las actas).
- **Categorías especiales de datos** (art. 9 RGPD): no metas en el censo ni en las notas del acta datos de salud, ideología, religión, afiliación sindical, origen étnico, vida sexual ni nada parecido. Si la asociación es religiosa, política o sindical, el simple hecho de pertenecer a ella ya es una categoría especial (art. 9.2.d RGPD): extrema el cuidado con el censo y con quién accede a la secretaría.
- **IA opcional y apagada por defecto**: si se activa (`VITE_IA_ACTIVA=1` y las variables privadas en Netlify), las notas de las deliberaciones y los títulos de los puntos se envían al proveedor (por defecto OpenAI, en EE. UU.): es una transferencia internacional que debe constar en la información de privacidad. Nunca se envían nombres de socios.
- **Convocatoria por email** (opcional): el nombre, el email y el código personal de cada socio pasan a Brevo (Francia, UE), encargado del tratamiento. En la asociación de demostración nunca se envía nada. Las claves `BREVO_API_KEY` y `REMITENTE_EMAIL` solo en Netlify.
- **Derechos**: la secretaría puede exportar los datos de un socio (acceso y portabilidad) o anonimizarlo (supresión) desde **Censo y códigos**. Las actas definitivas se conservan (art. 17.3.b RGPD).
- Las claves van en `.env` (ignorado por Git) y en las variables de entorno de Netlify.
- Si vuelves a ejecutar `supabase/seed.sql`, la asociación de ejemplo pierde la marca de demostración. Para dejarla como al principio, usa mejor **Configuración › Reiniciar demostración**.
- La tipografía Inter se sirve desde la propia app, sin pedirla a Google Fonts, para no enviar la IP de los socios a terceros.
