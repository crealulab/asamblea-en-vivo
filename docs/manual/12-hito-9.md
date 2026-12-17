# 12. Hito 9: quórum en tiempo real y segunda convocatoria

**Objetivo**: que la secretaría y la pantalla de la sala vean en directo si hay **quórum** (cuántos cuentan y cuántos hacen falta). Que la secretaría pueda **pasar a segunda convocatoria** cuando llegue su hora y **constituir la asamblea** cuando haya quórum. La base de datos comprueba la hora y el quórum, y deja constancia para el acta.

![Pantalla proyectada con la asamblea constituida](img/hito9-5-proyectar-en-curso.jpg)

## 12.1 Conceptos nuevos de este hito

| Concepto | Qué es, en llano |
| --- | --- |
| **Quórum** | Número mínimo de socios con voto que deben estar (en persona o representados) para que la asamblea pueda decidir. Por defecto: un tercio del censo con voto en primera convocatoria y cualquier número (mínimo 1) en segunda. La asociación lo cambia en Configuración según sus estatutos. |
| **Primera y segunda convocatoria** | La convocatoria fija dos horas. Si a la primera no hay quórum, se espera a la segunda, donde basta el mínimo. Entre las dos debe haber al menos el margen de la asociación (30 minutos por defecto). |
| **Decidir en el servidor** | El panel del navegador es solo informativo. La decisión de constituir la toma una función SQL (`iniciar_asamblea`), que vuelve a contar el quórum y mira la hora del servidor. Así no importa si el reloj del ordenador está mal o si alguien manipula la página. |
| **Zona horaria** | La base de datos guarda la fecha y la hora «de pared» («20/03/2027 18:00»). Para compararla con «ahora» hay que decir de qué país es esa hora: `at time zone 'Europe/Madrid'`. |
| **Hook propio de React** | Una función que empieza por `use` y agrupa estado y efectos para reutilizarlos. En este hito: `useAsambleaEnSala` (lee la asamblea y escucha cambios), `useDelegaciones` y `useAhora` (un reloj que se actualiza cada 15 s). |
| **`role="meter"`** | Etiqueta de accesibilidad para una barra que mide algo. Un lector de pantalla lee «Quórum, 3 de 7 necesarios» en vez de ver solo un rectángulo de color. |

## 12.2 Los archivos de este hito

```text
supabase/migrations/
└── 20261217010000_quorum.sql        ← SQL: quorum_asamblea, hora_convocatoria, iniciar_asamblea, pasar_a_segunda
src/
├── lib/
│   ├── quorumSala.ts (+ .test.ts)   ← cuenta presentes y representados y llama al motor de reglas; horas
│   ├── salaAsamblea.ts (+ .test.ts) ← hook useAsambleaEnSala (con Realtime) y mensajes de error
│   ├── tiempo.ts                    ← hook useAhora y horaDe («18:30»)
│   └── asistencia.ts                ← (cambia) tipo Delegacion y hook useDelegaciones
├── componentes/
│   └── PanelQuorum.tsx              ← barra de quórum con la marca del umbral (clara y oscura)
└── paginas/
    ├── Proyectar.tsx                ← (se sustituye) añade el panel de quórum
    └── admin/SalaAsamblea.tsx       ← (cambia) panel de quórum y los dos botones
```

## 12.3 Ejecutar la migración en Supabase

1. Abre `supabase/migrations/20261217010000_quorum.sql` (por ejemplo en el Bloc de notas), **Ctrl+A** y **Ctrl+C**.
2. En Supabase › **SQL Editor** › **New query**, pega con **Ctrl+V**.
3. **Antes de pulsar Run**, mira la línea 1: debe empezar por **dos guiones** (`-- ====`). Si al pegar se ha perdido uno, Postgres responde `syntax error at or near "-"`.
4. **Run** → «Success. No rows returned».

## 12.4 La base de datos: `20261217010000_quorum.sql`

### `quorum_asamblea`: el mismo cálculo que el motor de reglas

Cuenta, para una asamblea, los participantes **con derecho a voto**. Los **presentes** son los registrados en la sala. Los **representados** son los ausentes que han delegado en alguien presente. Con eso calcula los **necesarios**: en primera, el censo con voto × la fracción de la asociación, redondeado hacia arriba; en segunda, el mínimo de la asociación. Devuelve un JSON:

```json
{ "convocatoria": "primera", "censo_con_derecho": 19, "presentes": 3, "representados": 0,
  "computables": 3, "necesarios": 7, "alcanzado": false }
```

Con 19 socios con voto y un tercio: 19 / 3 = 6,33 → **7**.

### `hora_convocatoria`: horas con zona horaria

```sql
(a.fecha + a.hora_primera) at time zone 'Europe/Madrid'
```

Para la segunda toma la **mayor** de dos horas: la que pone la convocatoria, o la primera más el margen mínimo de la asociación.

### `iniciar_asamblea` y `pasar_a_segunda`: las ventanillas

Las dos siguen el mismo guion:

1. ¿Quien llama es la secretaría de esta asamblea? Si no → `sin_permiso`.
2. Bloquea la fila de la asamblea (`for update`) para que dos clics a la vez no hagan el paso dos veces.
3. ¿El estado lo permite? Para constituir: `convocada`. Para pasar a segunda: `convocada` y en primera. Si no → `estado_no_valido`.
4. ¿Ya es la hora? Si no → `antes_de_hora` (con la hora).
5. Solo para constituir: ¿hay quórum? Si no → `sin_quorum`.
6. Hace el cambio y lo anota en `registro_eventos` con la foto del quórum.

### Permisos

`quorum_asamblea` y `hora_convocatoria` no se pueden llamar desde la API (solo las usan las otras dos). `iniciar_asamblea` y `pasar_a_segunda` se pueden llamar con sesión (`authenticated`), pero la función comprueba que sea la secretaría. Un socio con sesión anónima recibe `sin_permiso`.

## 12.5 El código de la app

### `src/lib/quorumSala.ts` — funciones puras con tests

- `quorumDeLaSala(asistentes, delegaciones, convocatoria, reglas)` cuenta censo, presentes y representados a partir de las listas que ya tiene la sala, y llama a `calcularQuorum` del motor de reglas (hito 2).
- `fechaHora('2027-03-20', '18:00:00')` → objeto `Date` en hora local.
- `horaSegundaEfectiva(...)` → la hora de la segunda, nunca antes del margen mínimo.
- `textoQuorum(q)` → «Hay quórum en segunda convocatoria» o «Faltan 6 para el quórum en primera convocatoria».

### `src/lib/salaAsamblea.ts` — un hook con Realtime

`useAsambleaEnSala(id)` lee la asamblea y se suscribe a sus cambios (`event: 'UPDATE'` en `asambleas`). Cuando la secretaría pasa a segunda en la sala, la pantalla proyectada (otra pestaña u otro ordenador) se entera sola. Devuelve también `recargar`, para releer justo después de un paso.

### `src/lib/tiempo.ts` — un reloj

`useAhora()` devuelve la hora actual y se vuelve a pintar cada 15 segundos. Así el botón «Pasar a segunda convocatoria» se activa solo al llegar la hora, sin recargar.

### `PanelQuorum.tsx`

La barra se rellena con los que cuentan sobre el censo con voto. Una **marca vertical** señala cuántos hacen falta. Es naranja mientras falta gente y verde cuando hay quórum. Con `oscuro` se usa en la pantalla proyectada, con letra más grande.

### `SalaAsamblea.tsx`

Los botones llaman a la base de datos:

```ts
const { data, error } = await supabase.rpc('iniciar_asamblea', { p_asamblea: asambleaId })
```

Si la respuesta trae `ok: false`, `mensajeConstitucion` traduce el error a una frase en castellano. Debajo de los botones, una línea explica en cada momento qué falta («Se podrá constituir a partir de las…», «No hay quórum en primera: puedes pasar a segunda convocatoria», etc.).

## 12.6 Probar sin esperar a la fecha real

En la asamblea de prueba cambia **Fecha** a hoy, **1.ª convocatoria** a hace 25 minutos y **2.ª convocatoria** a dentro de 5 minutos, y pulsa **Guardar cambios**. Abre **Sala, QR y asistencia →** y, en otra pestaña, **Abrir la pantalla para proyectar ↗**.

**1. Primera convocatoria, sin quórum.** Con solo Ana registrada (Tomás no tiene voto): «1 de 7 necesarios». Los dos botones están desactivados y la línea de abajo dice a qué hora se podrá pasar a segunda.

![Sala en primera convocatoria](img/hito9-2-sala-primera.jpg)

![Pantalla proyectada en primera convocatoria](img/hito9-2-proyectar-primera.jpg)

**2. Llega más gente.** Registra a los socios 003 y 004 desde `http://127.0.0.1:5173/a/TOKEN` con sus códigos (los ves en la tabla del Censo). Sin recargar, la sala y la pantalla pasan a **3 de 7**.

![Pantalla proyectada con 3 de 7](img/hito9-3-proyectar-3-de-7.jpg)

**3. Llega la hora de la segunda.** El botón **Pasar a segunda convocatoria** se activa solo.

![Botón de segunda convocatoria activo](img/hito9-4-sala-puede-segunda.jpg)

Púlsalo: necesarios pasa a 1, y aparecen «3 de 1 necesarios» y «Hay quórum en segunda convocatoria». La pantalla proyectada cambia a «Segunda convocatoria» sin tocarla.

![Sala en segunda convocatoria con quórum](img/hito9-4-sala-segunda.jpg)

![Pantalla proyectada en segunda convocatoria](img/hito9-4-proyectar-segunda.jpg)

**4. Constituir.** **Constituir e iniciar la asamblea**: el estado pasa a **En curso** y aparece «Asamblea constituida en segunda convocatoria a las 10:15».

![Sala con la asamblea en curso](img/hito9-5-sala-en-curso.jpg)

**5. Lo que queda anotado.** En Supabase › **Table Editor** › `registro_eventos` aparecen dos filas nuevas:
- `segunda_convocatoria`, con el quórum que había en primera: 3 presentes, 7 necesarios, no alcanzado.
- `asamblea_iniciada`, con la foto del quórum en segunda: 3 presentes, 1 necesario.

## 12.7 Problemas frecuentes

| Síntoma | Causa y solución |
| --- | --- |
| Al pulsar un botón: «No se ha podido completar» | Falta la migración del hito 9 (la función no existe). Ejecútala (apartado 12.3). Si acabas de ejecutarla, espera un minuto: Supabase tarda un poco en ver funciones nuevas. |
| `syntax error at or near "-"` al ejecutar la migración | Se ha perdido un guion de la línea 1 al pegar. Añádelo para que empiece por `--`. |
| El botón de segunda no se activa | Todavía no es la hora de la 2.ª, o es antes de la 1.ª más el margen de la asociación. El botón se revisa cada 15 segundos. |
| «Todavía no es la hora» aunque el botón estaba activo | El reloj del ordenador va adelantado respecto al del servidor. Manda el del servidor. |
| La pantalla proyectada no cambia | Recárgala una vez. Si sigue igual, comprueba que la secretaría tiene sesión en esa pestaña: la pantalla la exige. |

## 12.8 Lista de comprobación final

- [ ] `npm test` → 89 tests en 13 archivos; `npm run lint` sin avisos; `npm run build` correcto.
- [ ] Migración ejecutada; una sesión anónima recibe `sin_permiso` en las dos funciones.
- [ ] El panel muestra los necesarios correctos en primera (un tercio) y en segunda (1).
- [ ] La sala y la proyección se actualizan sin recargar al llegar socios y al cambiar de convocatoria.
- [ ] Constituir deja la asamblea En curso y anota `asamblea_iniciada` con el quórum.
- [ ] Publicado en Netlify; `git status` no muestra `.env` ni `.netlify/`.

## 12.9 Guardar en GitHub

```powershell
git status
git add .
git commit -m "Hito 9: panel de quórum en tiempo real y segunda convocatoria"
git push origin main
```
