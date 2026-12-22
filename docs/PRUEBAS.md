# Cómo probar cada hito

Guía de pruebas manuales, hito a hito, con la app en local (`npm run dev`) o en la web publicada. Usa siempre la asociación ficticia El Olivar y la cuenta de prueba del [README](../README.md#cuentas-de-prueba).

## Probar el hito 4

Con `npm run dev` en marcha:

1. Abre http://localhost:5173/admin sin sesión: te lleva a `/admin/entrar`.
2. Con una contraseña incorrecta sale «El email o la contraseña no son correctos.».
3. Entra con la cuenta de prueba: verás «Hola, Carmen Ibarra (secretaría de prueba)», la asociación ficticia y sus reglas (1/3, 1 persona, hasta 2, 15 días, 30 minutos).
4. En **Configuración**, el recuadro verde dice que con 17 socios con derecho a voto harían falta 6 personas. Cambia las delegaciones a 3 y guarda: «Reglas guardadas.». En Inicio pone «Hasta 3», también después de recargar (F5).
5. Con 10 días de antelación aparece el aviso ámbar «Revisa los estatutos». Con quórum 4/3, al guardar sale un error en naranja y no se guarda.
6. Pulsa «Volver a los valores de la ley» y guarda para dejar la demo como estaba.
7. **Cerrar sesión** te devuelve a `/admin/entrar` y `/admin` deja de ser accesible.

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

### Convocar sin abrir el registro

Hace falta la migración `20261222110000_registro_separado.sql`.

1. Crea una asamblea y carga el censo en **Censo y códigos**. Pulsa **Marcar como convocada** y otra vez para confirmar.
2. Ya se puede **Enviar la convocatoria** (en la demo solo enseña la vista previa) y, desde el enlace, **No puedo ir: delegar mi voto** funciona.
3. Si un socio intenta **Registrar mi asistencia** antes de tiempo, ve «El registro de asistencia se abre en la sala el día de la asamblea…». La pantalla grande dice que el registro está cerrado.
4. En **Sala**, **Abrir el registro de asistencia**: ahora sí se registran y la pantalla grande enseña el QR.

