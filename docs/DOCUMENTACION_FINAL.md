# Asamblea en vivo · Memoria del proyecto

**Hackathon del Máster de IA · CreaLu · diciembre de 2026**

App publicada: <https://asamblea-en-vivo.netlify.app> · Repositorio: `crealulab/asamblea-en-vivo` · Versión `v1.0.0`

> Todos los datos de la app, de las capturas y del vídeo son ficticios (Asociación Vecinal El Olivar, 20 socios inventados).

## 1. Problema y solución

### El problema

En España hay decenas de miles de asociaciones pequeñas: clubes deportivos, AMPAs, asociaciones vecinales y culturales. Todas celebran al menos una asamblea general al año. En casi todas, la secretaría:

- pasa lista en papel y calcula el **quórum de memoria**;
- recoge **delegaciones** en papeles sueltos, sin controlar el límite de los estatutos;
- **cuenta los votos a mano**, a veces sin saber si un punto exige mayoría simple o cualificada;
- tarda días en **redactar el acta**.

Los errores tienen consecuencias legales: un acuerdo aprobado sin la mayoría que exige la Ley Orgánica 1/2002 se puede impugnar, y un socio sin derecho a voto que vota vicia el resultado.

### La solución

**Asamblea en vivo** es una app web que lleva la asamblea entera, de la convocatoria al acta:

1. **Antes**: la secretaría tiene el censo siempre al día, crea la asamblea con su orden del día y manda a cada socio la convocatoria con **su código personal**, por email o en una tarjeta impresa. Quien no puede ir **delega su voto desde el móvil**.
2. **Durante**: los socios entran escaneando el **QR** de la pantalla y escribiendo su código, sin instalar nada ni crear cuentas. La pantalla grande muestra el **quórum en directo**. Se vota desde el móvil y, al cerrar, la app aplica la **mayoría que toca**. Hay **turno de palabra** con cronómetro.
3. **Después**: el **acta se escribe sola** con lo registrado (asistentes, delegaciones, votos y acuerdos). Al hacerla definitiva queda sellada con una huella SHA-256 y un **QR para verificarla**.

La idea central: **las reglas las aplica la base de datos, no la pantalla.** Aunque alguien manipule su móvil, no puede votar dos veces, delegar por encima del límite ni cambiar un acta cerrada.

## 2. Cómo se usa

### 2.1 Antes de la asamblea

La secretaría gestiona el **censo permanente** en **Socios**. Puede importar un CSV, y la app enseña antes qué cambia en vez de sustituirlo todo.

![Página Socios](manual/img/hito19-4-socios.png)

Al cargar el censo de la asamblea, la app genera un **código personal** para cada socio. La secretaría pulsa **«Marcar como convocada»** y ya puede repartir los códigos en tarjetas imprimibles o por **email**: el botón «Enviar la convocatoria» manda a cada socio la fecha, el lugar, el orden del día, su código y el enlace. Convocar **no abre el registro de asistencia**: eso se hace en la sala el día de la asamblea, para que nadie se marque presente desde casa.

El socio que no puede ir abre el enlace, pulsa **«No puedo ir: delegar mi voto»**, escribe su código, busca a su representante y lo autoriza. Queda registrado con fecha y hora.

![Delegar desde el móvil](manual/img/hito19-1-delegar-movil.png)

### 2.2 En la sala

La pantalla grande enseña el QR y el quórum. Cada socio escanea, escribe su código y queda presente. Si alguien le delegó el voto, su móvil se lo dice.

![Pantalla grande con el QR y el quórum](manual/img/hito8-2-proyectar.jpg)

![Móvil del representante](manual/img/hito19-2-representante.png)

La secretaría abre la votación de cada punto. Los socios votan sí, no o abstención, por ellos y por sus representados. La pantalla solo muestra **cuántos** han votado; al cerrar, el resultado aparece animado, con la mayoría aplicada.

![Votar desde el móvil](manual/img/hito11-1-movil-votar.jpg)

![Resultado en la pantalla grande](manual/img/hito11-6-proyectar-aprobado.jpg)

### 2.3 Después

Al finalizar, el borrador del acta ya contiene todo lo que exige la ley. La secretaría solo resume las deliberaciones (puede ayudarse de una IA opcional, apagada por defecto). Después la marca como **definitiva**: lleva un código y un QR, y cualquiera puede comprobar en `/verificar` que no se ha tocado, sin ver datos personales.

![Acta definitiva con su QR](manual/img/hito18-6-acta-qr.jpg)

Para practicar sin 20 móviles, la asociación de demostración tiene un **modo ensayo** que simula llegadas, delegaciones, votos y peticiones de palabra **con las mismas reglas** que una asamblea real.

## 3. Arquitectura y seguridad

```mermaid
flowchart LR
  N[Navegador<br/>secretaría · pantalla · móvil] --> W[Netlify<br/>web + funciones]
  N -- RPC --> DB[(Supabase UE<br/>Postgres + RLS)]
  W -- sesión de quien llama --> DB
  W --> B[Brevo · correo]
  DB -- Realtime --> N
```

| Capa | Tecnología | Por qué |
| --- | --- | --- |
| Interfaz | React 19, Vite, TypeScript, Tailwind 4 | *Mobile-first*, rápida e instalable (PWA) |
| Reglas | TypeScript puro (`src/reglas`) con tests | Quórum y mayorías probados sin base de datos |
| Datos | Supabase en Frankfurt: Postgres, Auth, Realtime | RLS, funciones SQL y tiempo real, con los datos en la UE |
| Servidor | Funciones de Netlify | Correo (Brevo) e IA opcional, sin exponer claves |

**Decisiones de seguridad clave:**

- **Seguridad por filas (RLS) en todas las tablas**: sin sesión no se ve nada, la secretaría solo ve su asociación y cada móvil solo su fila.
- **Operaciones críticas como funciones SQL (RPC)** `security definer` con `search_path` vacío. Registrar asistencia, delegar, votar, cerrar votaciones, finalizar y sellar el acta no se pueden hacer escribiendo en las tablas: el navegador no tiene permiso.
- **Socios sin cuenta**: cada móvil abre una sesión anónima que se vincula a un único código. Tras 5 intentos fallidos se bloquea 15 minutos.
- **Voto secreto de verdad**: en una votación secreta, al cerrar se **borra la opción** de cada voto y solo queda constancia de que votó. Ni la secretaría ni la base de datos pueden saber después qué votó cada uno.
- **Actas inmutables**: al marcarla como definitiva se guarda la huella **SHA-256** del texto normalizado y un código de verificación. Unos disparadores impiden cambiarla; se corrige con un acta de rectificación. El navegador calcula la misma huella, y un script comprueba que coinciden.
- **Delegación desde el móvil sin exponer el censo**: hay que identificarse con el código, buscar con al menos 3 letras, y como mucho salen 5 resultados y 30 búsquedas cada 10 minutos.
- **Claves fuera del código**: `.env` nunca se ha subido. Las claves de Brevo y de la IA solo viven en Netlify. Las funciones usan la sesión de quien llama, no una clave maestra.
- **35 comprobaciones automáticas de seguridad** (`npm run comprobar-supabase`) contra la base de datos real. Por ejemplo: no se puede votar con un enlace falso, no se puede escribir en `delegaciones` directamente y la función interna de códigos no se puede llamar.

## 4. Cumplimiento legal

### Ley Orgánica 1/2002, reguladora del derecho de asociación (art. 12)

- Quórum por defecto: **un tercio** de los socios con voto en primera convocatoria y **cualquier número** en segunda, con al menos 30 minutos entre ambas.
- **Mayoría simple** (más síes que noes) y **mayoría cualificada** (síes por encima de la mitad de presentes y representados) para modificar estatutos, disolver, disponer de bienes y remunerar a la junta. La app sugiere la mayoría según la materia del punto.
- **Todo es configurable por asociación**, porque los estatutos pueden fijar otras reglas: quórum, límite de delegaciones, días de antelación y si se permite delegar desde el móvil.
- Los socios sin derecho a voto pueden asistir, pero no cuentan para el quórum ni votan.
- El acta recoge la convocatoria, los asistentes, el quórum, el orden del día, los resultados y los acuerdos.

### RGPD y LOPDGDD

- **Minimización**: solo número, nombre, apellidos, email y derecho a voto. Sin DNI, teléfono ni dirección.
- **Roles**: la asociación es responsable del tratamiento y la app, encargada. Las condiciones incluyen el contrato del **art. 28 RGPD** y se guarda qué versión aceptó cada secretaría.
- **Subencargados en la UE**: Supabase (Frankfurt) y Brevo (Francia). La IA opcional se avisa como transferencia internacional.
- **Derechos**: exportar los datos de un socio (acceso y portabilidad) y anonimizarlo (supresión). Las actas definitivas se conservan, como permite el art. 17.3.b.
- **Privacidad desde el diseño**: voto secreto real, verificación pública sin datos personales, nombre de pila en la pantalla grande y la tipografía servida desde la propia app (sin Google Fonts).
- **Categorías especiales** (art. 9): la app avisa de no guardarlas, y de que en asociaciones religiosas, políticas o sindicales la simple pertenencia ya lo es.
- La **información de privacidad** y las **condiciones** son plantillas que cada asociación completa con sus datos.

## 5. Proceso de *vibe coding* por hitos

El proyecto se construyó en 9 días (14-22 de diciembre de 2026) conversando con Claude:

- **Lucía** decidía qué construir y probaba cada hito.
- **Claude** proponía el plan, escribía el código, lo probaba y documentaba.

Reglas de trabajo, fijadas desde el principio:

1. **Primero el plan**: arquitectura, modelo de datos, pantallas y una lista de hitos pequeños, cada uno probable por separado. Sin código hasta aprobarlo.
2. **Hito a hito**: al acabar cada uno, cómo probarlo, *commit* en español y registro en `DECISIONES.md`.
3. **Manual educativo en paralelo** (`docs/manual`, 23 capítulos con capturas), para poder rehacerlo sin IA.
4. **Seguridad innegociable**: solo datos ficticios, ninguna clave en el chat ni en el repositorio, y los cambios en la base de datos los ejecuta Lucía.

| Días | Hitos |
| --- | --- |
| 14-15 dic | Plan, esqueleto e identidad CreaLu (1), motor de reglas con tests (2), GitHub y manual |
| 16 dic | Supabase con RLS y datos ficticios (3), inicio de sesión (4), Netlify (5), asambleas y orden del día (6) |
| 17 dic | Censo CSV y códigos (7), QR y entrada (8), quórum en directo (9), delegaciones (10), votación (11), acta y PDF (12), historial (13) |
| 18 dic | IA opcional (14), pulido (15), marca por asociación (16), alta autónoma y PWA (17), ensayo, turnos y acta verificable (18), contraste AA |
| 22 dic | Vídeo, delegación desde el móvil, censo permanente y convocatoria por email (19), entrega |

El hito 19 nació de **ver el vídeo de la demo**. Lucía detectó que no se entendía el código, que delegar era confuso, que el QR se cortaba y que no quedaba claro cómo se genera el acta. Se resolvió en la propia app, no solo en el vídeo.

## 6. Decisiones y problemas clave

Selección del registro completo de [DECISIONES.md](../DECISIONES.md):

- **Reglas en la base de datos, no en la pantalla.** Cada regla legal es una función SQL o un disparador. El motor en TypeScript sirve para enseñar avisos al instante, pero quien decide es Postgres.
- **Socios sin cuenta, con sesión anónima y código por asamblea.** Cero fricción para personas mayores y, a la vez, un solo registro por código.
- **Votación secreta que borra la opción al cerrar**, en vez de cifrarla: lo que no existe no se puede filtrar.
- **Huella SHA-256 calculada igual en el navegador y en Postgres**, con el texto normalizado (saltos de línea, espacios). Un script comprueba que coinciden.
- **Modo ensayo con las mismas tablas y disparadores** que la sesión real, en vez de datos «pintados»: así el ensayo también prueba las reglas.
- **Problema de Realtime**: dos componentes suscritos al mismo canal hacían fallar Supabase. Se resolvió dando un nombre único a cada canal.
- **Problema de contraste**: el naranja CreaLu daba 3,1:1 sobre crema. Cada tema tiene ahora colores oscuros para fondo claro y los de marca para fondo oscuro, y se llegó a Accesibilidad 100.
- **Problema del QR cortado** en la pantalla grande cuando había votación y turnos: el QR se queda fijo arriba y se adapta al alto de la pantalla.
- **Convocar no es abrir el registro.** Al principio «convocada» también significaba «registro abierto». Lucía lo detectó al probar el correo real: para enviar la convocatoria había que abrir el registro. Ahora son dos pasos, y la base de datos rechaza registrarse antes de tiempo (`registro_no_abierto`).
- **La primera prueba real del correo** destapó tres fallos de configuración, no de código: el bloqueo de IP de Brevo (Netlify cambia de IP), una errata en el remitente (Brevo acepta el encargo y lo rechaza después) y una clave pegada por error en un chat, que se **borró y se rotó** al momento. Desde entonces, si Brevo rechaza un envío, la app dice la causa concreta.
- **Una sola cuenta de correo para toda la app**, con el nombre de la asociación como remitente y «responder a» la secretaría. Las asociaciones no configuran nada, y la clave nunca sale de Netlify.

## 7. Métricas

| Métrica | Valor |
| --- | --- |
| Tests unitarios (Vitest) | **203** en 30 archivos, todos en verde |
| Comprobaciones de seguridad contra la base de datos | **35**, todas en verde |
| Lighthouse móvil, Accesibilidad | **100** (portada y entrada del socio) |
| Commits en el repositorio | **42**, en español, uno o varios por hito |
| Migraciones SQL | 15 (unas 3.330 líneas) |
| Código de la app (TypeScript, sin tests) | unas 9.500 líneas, más 1.600 de tests |
| Manual educativo | 23 capítulos con capturas |
| Vídeo de la demo | 2:37, 1920x1080, con subtítulos y música original generada por código |
| Escaneo de secretos en todo el historial de git | 0 claves reales; `.env` nunca se ha subido |

## 8. Limitaciones y próxima versión

**Limitaciones conocidas:**

- La **información de privacidad y las condiciones** son plantillas: cada asociación debe completarlas antes de usar la app con socios reales.
- El **correo** usa el plan gratuito de Brevo, con 300 correos al día para todas las asociaciones. A escala harán falta un plan de pago y un dominio propio verificado (SPF y DKIM).
- La **delegación desde el móvil** solo es válida si los estatutos no exigen la autorización firmada en papel. Por eso viene desactivada.
- No hay **voto a distancia**: hay que estar en la sala (presente o representado), como en la mayoría de estatutos.
- Los **correos de cuenta** (confirmar el alta, recuperar la contraseña) los envía Supabase. Su servicio de serie solo permite unos 2 correos por hora: en producción se conecta a Brevo por SMTP (manual, capítulo 23).
- La **IA** para redactar deliberaciones es opcional y está apagada por defecto, porque supone una transferencia internacional.

**Próxima versión: grabar la sesión y redactar el acta con la transcripción.** Un botón **Grabar sesión** grabaría solo audio en trozos de 2 minutos y los transcribiría mientras la asamblea sigue. Como la app sabe cuándo empezó cada punto, repartiría la transcripción por puntos, y la IA propondría las deliberaciones. Los datos exactos seguirían saliendo de la base de datos. Antes de construirla hace falta:

- avisar a los asistentes, porque la voz es un dato personal;
- borrar el audio y la transcripción al cerrar el acta;
- incluir al proveedor de transcripción como encargado del tratamiento;
- cubrir la transferencia internacional.

El coste estimado es de unos 0,40 € por asamblea de una hora.

## 9. Cumplimiento de requisitos

| Requisito | Dónde se cumple | Estado |
| --- | --- | --- |
| App web desplegada y usable desde el móvil | https://asamblea-en-vivo.netlify.app · diseño *mobile-first* | ✅ |
| Dos roles: secretaría y socio | Cuenta con contraseña para la secretaría; socio con código, sin cuenta | ✅ |
| Quórum, delegaciones, votación, mayorías y acta | Hitos 4 a 18; reglas en funciones SQL y disparadores | ✅ |
| Repositorio Git con commits pequeños en español | `crealulab/asamblea-en-vivo`, etiquetas `v1.0.0` a `v1.0.2` | ✅ |
| README con ejecución, migraciones, variables y cuentas de prueba | `README.md` | ✅ |
| Registro de decisiones | `DECISIONES.md`, con índice | ✅ |
| Documentación final y vídeo | Esta memoria (MD y PDF) y vídeo de 2:37 con subtítulos | ✅ |
| Solo datos ficticios | Asociación Vecinal El Olivar, 20 socios inventados, `secretaria@example.com` | ✅ |
| Ley Orgánica 1/2002: quórum, delegación, mayorías, acta | Motor de reglas y base de datos (apartado 4) | ✅ |
| RGPD y LOPDGDD: minimización, información, derechos | Censo sin DNI ni teléfono; exportar y anonimizar socio; privacidad y condiciones | ✅ (plantillas a completar por cada asociación) |
| Voto secreto | Se borra la opción al cerrar la votación | ✅ |
| Datos en la UE | Supabase en Frankfurt; Brevo en Francia | ✅ |
| Transferencias internacionales | Solo la IA opcional, apagada por defecto y avisada | ✅ |
| Seguridad: RLS y funciones con permisos mínimos | Todas las tablas con RLS; 35 comprobaciones contra la base real | ✅ |
| Ninguna clave en el repositorio | Escaneo de todo el historial: 0 claves reales | ✅ |
| Tests automáticos | Vitest, todos en verde | ✅ |
| Accesibilidad | Lighthouse móvil 100 | ✅ |
| Marca CreaLu | Colores e Inter; tema configurable por asociación | ✅ |

---

*Asamblea en vivo · Hecho por CreaLu · Máster IA · Hackathon 2026*
