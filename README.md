# Asamblea en vivo

App web para que las asociaciones pequeñas (clubes, AMPAs, asociaciones vecinales) celebren sus asambleas sin contar votos a mano: registro de asistentes por QR, quórum en tiempo real, votación desde el móvil y borrador del acta al terminar.

Proyecto de hackathon del máster. **Todos los datos son ficticios.**

## Estado

| Hito | Descripción | Estado |
| --- | --- | --- |
| 1 | Esqueleto del proyecto e identidad visual | Hecho |
| 2 | Motor de reglas (quórum y mayorías) con tests | Hecho |
| 3 | Base de datos en Supabase y datos ficticios | Pendiente |
| 4 | Inicio de sesión de la secretaría y configuración | Pendiente |
| 5 | Despliegue en Netlify | Pendiente |
| 6 | Crear asamblea y orden del día | Pendiente |
| 7 | Importar censo desde CSV | Pendiente |
| 8 | QR y entrada del socio | Pendiente |
| 9 | Panel de quórum en tiempo real | Pendiente |
| 10 | Voto delegado con límite | Pendiente |
| 11 | Votación en vivo | Pendiente |
| 12 | Acta automática y PDF | Pendiente |
| 13 | Historial | Pendiente |
| 14 | Acta redactada con IA (opcional) | Pendiente |
| 15 | Pulido para la demo | Pendiente |

## Arquitectura

- **Frontend**: React + Vite + TypeScript + Tailwind CSS, una sola app con tres zonas:
  - `/admin` consola de la secretaría (escritorio).
  - `/proyectar/:asambleaId` panel para la pantalla grande.
  - `/a/:token` entrada del socio desde el QR (móvil, mobile-first).
- **Backend**: Supabase (Postgres, Auth, RLS y Realtime). Las operaciones críticas (registrar asistencia, delegar, votar, cerrar votación) serán funciones SQL para que no se puedan saltar desde el navegador.
- **Motor de reglas**: TypeScript puro en `src/reglas/` (quórum, mayorías, delegaciones y plazos de convocatoria), con tests de Vitest. No depende de React ni de Supabase, así se puede probar solo.
- **Despliegue**: Netlify (`netlify.toml` ya incluido).

El plan completo y las decisiones están en [DECISIONES.md](DECISIONES.md).

## Manual paso a paso

En [docs/manual](docs/manual/README.md) hay una guía educativa, con capturas, de todo lo que se ha hecho: herramientas, comandos, el código de cada archivo explicado y los problemas que se resolvieron. Sirve para rehacer el proyecto desde cero.

## Cómo ejecutarla

Requisitos: Node.js 20 o superior.

```bash
npm install
cp .env.example .env   # a partir del hito 3, rellena las claves de Supabase
npm run dev            # abre http://localhost:5173
```

Otros comandos:

```bash
npm run build    # compila para producción en dist/
npm run lint     # revisa el código con oxlint
npm test         # ejecuta los tests una vez
npm run test:watch  # repite los tests al guardar cambios
npm run capturas # con la app arrancada, regenera las capturas del manual
```

## Cuentas de prueba

Se añadirán en el hito 3, junto con la asociación ficticia y sus unos 20 socios inventados.

## Privacidad

- Solo datos ficticios en el repositorio y en la demo.
- Las claves van en `.env` (ignorado por Git) y en las variables de entorno de Netlify.
- La tipografía Inter se sirve desde la propia app, sin pedirla a Google Fonts, para no enviar la IP de los socios a terceros.
