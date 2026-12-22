# Manual: cómo construir «Asamblea en vivo» paso a paso

Este manual explica, paso a paso, todo lo que hemos hecho para construir la app. Con él puedes repetir el proyecto desde cero sin ayuda. En cada capítulo verás:

- **Qué hacemos y por qué**, en lenguaje llano.
- **Los comandos exactos** que se escriben en la terminal.
- **El código** de cada archivo, con el **tipo de código** que es (TypeScript, CSS, HTML, configuración…) y qué hace cada parte.
- **Cómo comprobar** que ha funcionado, con capturas.
- **Problemas que nos encontramos** y cómo los resolvimos.

## Índice

| Capítulo | Contenido |
| --- | --- |
| [0. Conceptos básicos](00-conceptos.md) | Qué es cada herramienta y cada tipo de archivo. Glosario. |
| [1. Preparar el ordenador](01-entorno.md) | Instalar Node.js, Git, GitHub Desktop y un editor. |
| [2. Hito 1: esqueleto e identidad visual](02-hito-1.md) | Crear el proyecto, Tailwind con los colores de CreaLu, rutas y portada. |
| [3. Guardar el proyecto en GitHub](03-github.md) | Git, commits, repositorio privado y subida. Problemas de cuentas. |
| [4. Arrancar la app y hacer capturas](04-arrancar.md) | Servidor de desarrollo, comprobar en el navegador y capturas automáticas. |
| [5. Hito 2: motor de reglas con tests](05-hito-2.md) | Quórum y mayorías según la LO 1/2002, y tests automáticos. |
| [6. Hito 3: base de datos en Supabase](06-hito-3.md) | Proyecto en Supabase, tablas, seguridad por filas (RLS), claves, datos ficticios y cuenta de prueba. |
| [7. Hito 4: inicio de sesión y configuración](07-hito-4.md) | Entrar como secretaría, proteger pantallas, contexto de React, rutas anidadas y formulario de reglas con validación. |
| [8. Hito 5: publicar en Netlify](08-hito-5.md) | Desplegar la app en internet con la CLI de Netlify, variables de entorno y visibilidad pública. |
| [9. Hito 6: crear asamblea y orden del día](09-hito-6.md) | Formulario de asamblea, orden del día con mayorías por materia, rutas con parámetros y guardado en Supabase. |
| [10. Hito 7: importar el censo y generar códigos](10-hito-7.md) | Leer un CSV con PapaParse, validarlo con Zod, upsert en Supabase, códigos aleatorios seguros y tarjetas imprimibles. |
| [11. Hito 8: QR de la sala y entrada del socio](11-hito-8.md) | Sesiones anónimas, funciones SQL `security definer`, RPC, Realtime, QR con qrcode.react y límite de intentos. |
| [12. Hito 9: quórum en tiempo real y segunda convocatoria](12-hito-9.md) | Panel de quórum con Realtime, horas con zona horaria, funciones SQL que deciden en el servidor y hooks propios de React. |
| [13. Hito 10: voto delegado con límite](13-hito-10.md) | Representación según la LO 1/2002, triggers, cambiar una política RLS, bloqueo de fila contra condiciones de carrera y validar dos veces. |
| [14. Hito 11: votación en vivo](14-hito-11.md) | Voto secreto real, todo o nada en una transacción, trigger guardián con variable de transacción y Realtime sin exponer los votos. |
| [15. Hito 12: acta automática y PDF](15-hito-12.md) | Contenido legal del acta, libro de actas y rectificación, conservación de datos al finalizar, función pura con tests, Markdown seguro y CSS de impresión. |
| [16. Hito 13: historial](16-hito-13.md) | Recursos anidados de PostgREST, filtrar en el navegador o en el servidor, normalizar texto con NFD y estado del acta a partir de sus versiones. |
| [17. Hito 14: acta redactada con IA](17-hito-14.md) | Integración opcional mediante una función de Netlify, sin claves de IA en el navegador y sin enviar datos personales. |
| [18. Hito 15: pulido y preparación de la demo](18-hito-15.md) | Votación nominal configurable, carga por rutas, navegación accesible y comprobaciones finales. |
| [19. Hito 16: personalización por asociación](19-hito-16.md) | Logo en Supabase Storage y temas predefinidos de colores aplicados al administrador, el móvil del socio y la proyección. |
| [20. Revisión final: privacidad, derechos y demo](20-revision-final.md) | Revisar trabajo ajeno, arreglar la IA, límite de uso en la base de datos, información RGPD, exportar y anonimizar socios y reiniciar la demo sin romper la inmutabilidad. |
| [21. Hito 17: alta de asociaciones y app instalable](21-hito-17.md) | Alta con email confirmado, creación de la asociación en la base de datos, condiciones y encargo del tratamiento, asistente de primeros pasos y PWA que nunca guarda datos en directo. |
| [22. Hito 18: ensayo, turno de palabra, resultados y acta con QR](22-hito-18.md) | Simular una asamblea con las mismas reglas, cola de intervenciones con estados, animación accesible y acta verificable con huella SHA-256 sin publicar datos personales. |
| [23. Hito 19: delegar desde el móvil, censo permanente y convocatoria por email](23-hito-19.md) | Delegación autorizada por el propio socio con todas las reglas en la base de datos, página Socios con importación que compara, y correos con Brevo paso a paso (cuenta gratis, clave en Netlify, límites y qué no hacer con la clave). |

Los capítulos siguientes se irán añadiendo con cada hito.

## Convenciones del manual

- Los bloques marcados como `powershell` son comandos para la terminal de Windows (PowerShell). Se escriben uno a uno y se pulsa Intro.
- Los bloques `tsx`, `ts`, `css`, `html`, `json` o `toml` son el contenido de un archivo. La primera línea del texto indica en qué archivo va.
- Las rutas de archivo (por ejemplo `src/index.css`) son siempre relativas a la carpeta del proyecto: `C:\Users\Lu\Documents\GitHub\asamblea-en-vivo`.
- 💡 marca un consejo y ⚠️ un error frecuente.

## Mapa del proyecto

```text
asamblea-en-vivo/
├── docs/manual/        ← este manual y sus capturas (img/)
├── public/             ← archivos que se sirven tal cual (favicon, ejemplos/ con CSV de censo)
├── scripts/            ← utilidades (capturas, cuenta de prueba, comprobar Supabase)
├── supabase/           ← SQL de la base de datos (migrations/ y seed.sql)
├── src/                ← el código de la app
│   ├── componentes/    ← piezas reutilizables (Logo, ProveedorSesion, RutaSecretaria, ListaAsambleas)
│   ├── lib/            ← conexión con Supabase, sesión y asociación
│   ├── paginas/        ← pantallas completas (Portada, NoEncontrada, admin/…)
│   ├── reglas/         ← motor de quórum y mayorías (hito 2)
│   ├── index.css       ← estilos globales y colores de marca
│   ├── main.tsx        ← punto de entrada de React
│   └── router.tsx      ← qué pantalla se ve en cada dirección
├── .env.example        ← plantilla de claves (sin valores reales)
├── DECISIONES.md       ← registro de decisiones técnicas
├── README.md           ← presentación del proyecto
├── index.html          ← la página HTML que carga la app
├── netlify.toml        ← configuración del despliegue
├── package.json        ← dependencias y comandos (npm run …)
└── vite.config.ts      ← configuración de Vite
```
