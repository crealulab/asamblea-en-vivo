# 5. Hito 2: motor de reglas con tests

**Objetivo**: escribir, aparte de las pantallas, la parte de la app que «sabe de leyes»: cuándo hay quórum, cuándo se aprueba un acuerdo, qué delegaciones son válidas y si se respetan los plazos de la convocatoria. Y comprobarlo con **tests automáticos**, para no tener que contar a mano cada vez que cambiamos algo.

**Resultado**: 31 tests en verde.

![Los 31 tests pasan](img/tests-ok.png)

## 5.1 Conceptos nuevos de este hito

| Concepto | Qué es |
| --- | --- |
| **Motor de reglas** | Un conjunto de funciones que aplican la ley (LO 1/2002, art. 12) a unos números. No dibuja nada en pantalla ni guarda nada: solo calcula. |
| **Función pura** | Una función que recibe datos y devuelve un resultado, siempre el mismo para los mismos datos, sin tocar la pantalla, la base de datos ni la hora del ordenador. Son las más fáciles de probar. |
| **Test (prueba automática)** | Un pequeño programa que llama a una función con datos conocidos y comprueba que el resultado es el esperado. Si alguien rompe la regla sin querer, el test se pone en rojo. |
| **Vitest** | La herramienta que busca los archivos `*.test.ts`, los ejecuta y muestra cuántos pasan y cuántos fallan. Usa la misma configuración que Vite. |
| **`interface` y `type`** | En TypeScript describen la **forma** de los datos (qué campos hay y de qué tipo). Si pasas un dato mal escrito, el editor lo marca en rojo antes de ejecutar nada. |
| **`export` / `import`** | `export` hace que una función o tipo se pueda usar desde otros archivos; `import` la trae. |

💡 **Por qué separar las reglas de la interfaz**: la misma regla del quórum la usarán el panel que se proyecta, la consola de la secretaría y el acta. Si está en un solo sitio, se arregla en un solo sitio y se prueba una vez.

## 5.2 Las reglas legales que vamos a programar

Son las del artículo 12 de la Ley Orgánica 1/2002, que se aplican **si los estatutos no dicen otra cosa**. Por eso todas son configurables.

| Regla | Valor por defecto | Ejemplo |
| --- | --- | --- |
| Quórum en primera convocatoria | Un tercio de los socios con derecho a voto (presentes + representados) | 20 socios → hacen falta **7** (6,67 redondeado hacia arriba) |
| Quórum en segunda convocatoria | Cualquier número (pero nunca 0) | Basta con 1 |
| Mayoría simple | Más «sí» que «no»; las abstenciones no cuentan; el empate rechaza | 3 sí, 2 no, 10 abst. → aprobado |
| Mayoría cualificada | «Sí» por encima de la mitad de presentes y representados | 20 presentes → hacen falta **11**; 10 no bastan |
| Materias de mayoría cualificada | Estatutos, disolución, disposición de bienes, remuneración de la junta | — |
| Delegaciones por persona | 2 como máximo | La tercera se rechaza |
| Antelación de la convocatoria | 15 días | Con 14 días sale un aviso |
| Entre primera y segunda convocatoria | 30 minutos | A las 18:29 aún no se puede pasar a segunda |

## 5.3 Instalar Vitest y añadir los comandos

```powershell
cd C:\Users\Lu\Documents\GitHub\asamblea-en-vivo
```

```powershell
npm install -D vitest@^5.1.2
```

- `-D`: es una herramienta de desarrollo, no llega a la web publicada.
- `@^5.1.2`: versión 5.1.2 o una posterior compatible.

Ahora añadimos dos comandos a `package.json` sin abrir el archivo:

```powershell
npm pkg set scripts.test="vitest run" "scripts.test:watch=vitest"
```

Esto deja en `package.json` (tipo: **JSON**, configuración):

```json
"scripts": {
  "test": "vitest run",
  "test:watch": "vitest"
}
```

- `npm test` ejecuta todos los tests **una vez** y termina.
- `npm run test:watch` se queda esperando y **repite los tests cada vez que guardas** un archivo. Muy cómodo mientras programas. Se para con `Ctrl + C`.

Creamos la carpeta del motor:

```powershell
New-Item -ItemType Directory src\reglas
```

## 5.4 Los archivos del motor

Son 6 archivos de código y 4 de tests, todos **TypeScript** (`.ts`, sin `x` porque no tienen pantallas de React).

```text
src/reglas/
├── tipos.ts              ← formas de los datos y reglas por defecto
├── quorum.ts             ← ¿está constituida la asamblea?
├── mayorias.ts           ← ¿se aprueba el acuerdo?
├── delegaciones.ts       ← ¿es válida esta delegación?
├── convocatoria.ts       ← plazos (15 días, 30 minutos)
├── index.ts              ← reúne todo para importarlo de una vez
├── quorum.test.ts        ← tests del quórum
├── mayorias.test.ts      ← tests de las mayorías
├── delegaciones.test.ts  ← tests de las delegaciones
└── convocatoria.test.ts  ← tests de los plazos
```

⚠️ Los archivos deben guardarse en **UTF-8** (por las tildes). En VS Code se ve abajo a la derecha.

### 5.4.1 `src/reglas/tipos.ts`

**Tipo**: TypeScript (definición de tipos y constantes)

```ts
/**
 * Tipos y reglas por defecto del motor de quórum y mayorías.
 *
 * Los valores por defecto son los del artículo 12 de la Ley Orgánica 1/2002,
 * que solo se aplican si los estatutos de la asociación no dicen otra cosa.
 * Por eso cada asociación puede cambiarlos.
 */

/** Fracción, por ejemplo 1/3. Se usan enteros para no arrastrar decimales. */
export interface Fraccion {
  numerador: number
  denominador: number
}

export type Convocatoria = 'primera' | 'segunda'

export type TipoMayoria = 'simple' | 'cualificada'

/** Materia de un punto del orden del día. Las cuatro últimas exigen mayoría cualificada según la LO 1/2002. */
export type Materia = 'ordinaria' | 'estatutos' | 'disolucion' | 'bienes' | 'remuneracion'

export interface ReglasAsociacion {
  /** Parte del censo con derecho a voto que debe estar presente o representada en primera convocatoria. */
  quorumPrimera: Fraccion
  /** Mínimo de personas presentes o representadas en segunda convocatoria (la ley dice «cualquier número»). */
  quorumSegundaMinimo: number
  /** Cuántos socios puede representar, como máximo, una misma persona. */
  maxDelegaciones: number
  /** Días mínimos entre el envío de la convocatoria y la reunión. */
  diasAntelacionConvocatoria: number
  /** Minutos mínimos entre la primera y la segunda convocatoria. */
  minutosEntreConvocatorias: number
}

export const REGLAS_LO_1_2002: ReglasAsociacion = {
  quorumPrimera: { numerador: 1, denominador: 3 },
  quorumSegundaMinimo: 1,
  maxDelegaciones: 2,
  diasAntelacionConvocatoria: 15,
  minutosEntreConvocatorias: 30,
}

/** Lanza un error si el valor no es un entero mayor o igual que cero. */
export function comprobarEnteroNoNegativo(valor: number, nombre: string): void {
  if (!Number.isInteger(valor) || valor < 0) {
    throw new RangeError(`${nombre} debe ser un número entero mayor o igual que 0 (recibido: ${valor})`)
  }
}
```

Qué hace cada parte:

- `/** … */` son **comentarios de documentación**: el editor los muestra al pasar el ratón por encima.
- `interface Fraccion` dice que una fracción tiene `numerador` y `denominador`, los dos números. Guardamos `1/3` así, y no como `0,333`, para no perder precisión.
- `type Convocatoria = 'primera' | 'segunda'` significa «solo puede valer uno de estos dos textos». Si escribes `'primer'`, TypeScript lo marca como error.
- `interface ReglasAsociacion` es la ficha de reglas de una asociación.
- `const REGLAS_LO_1_2002` son los valores por defecto de la ley.
- `comprobarEnteroNoNegativo` protege al resto de funciones: si alguien pasa `-1` o `5,5` socios, se detiene con un error claro (`RangeError`) en lugar de dar un resultado absurdo.
- La comilla invertida `` `…${nombre}…` `` es una **plantilla de texto**: mete el valor de la variable dentro de la frase.

### 5.4.2 `src/reglas/quorum.ts`

**Tipo**: TypeScript (función pura)

```ts
import { comprobarEnteroNoNegativo, type Convocatoria, type ReglasAsociacion } from './tipos'

export interface DatosQuorum {
  /** Socios del censo con derecho a voto. */
  censoConDerecho: number
  /** Socios con derecho a voto que están en la sala. */
  presentes: number
  /** Socios con derecho a voto ausentes que han delegado en alguien presente. */
  representados: number
  convocatoria: Convocatoria
  reglas: ReglasAsociacion
}

export interface ResultadoQuorum {
  /** Presentes más representados: lo que cuenta para el quórum. */
  computables: number
  /** Cuántos hacen falta en esta convocatoria. */
  necesarios: number
  /** Cuántos faltan para alcanzarlo (0 si ya se alcanza). */
  faltan: number
  alcanzado: boolean
}

/**
 * Calcula si la asamblea queda válidamente constituida.
 * Los socios sin derecho a voto no se pasan aquí: asisten, pero no cuentan.
 */
export function calcularQuorum(datos: DatosQuorum): ResultadoQuorum {
  const { censoConDerecho, presentes, representados, convocatoria, reglas } = datos
  comprobarEnteroNoNegativo(censoConDerecho, 'El censo con derecho a voto')
  comprobarEnteroNoNegativo(presentes, 'Los presentes')
  comprobarEnteroNoNegativo(representados, 'Los representados')

  const computables = presentes + representados
  if (computables > censoConDerecho) {
    throw new RangeError(
      `Presentes y representados (${computables}) no pueden superar el censo con derecho a voto (${censoConDerecho})`,
    )
  }

  let necesarios: number
  if (convocatoria === 'primera') {
    const { numerador, denominador } = reglas.quorumPrimera
    // Redondeo hacia arriba con enteros: con 20 socios y 1/3 hacen falta 7, no 6,67.
    necesarios = Math.ceil((censoConDerecho * numerador) / denominador)
  } else {
    necesarios = reglas.quorumSegundaMinimo
  }
  // Nunca se constituye una asamblea sin nadie.
  necesarios = Math.max(necesarios, 1)

  return {
    computables,
    necesarios,
    faltan: Math.max(necesarios - computables, 0),
    alcanzado: computables >= necesarios,
  }
}
```

- `import { … } from './tipos'`: trae lo que necesitamos del archivo anterior. `type` delante indica que solo es un tipo (desaparece al compilar).
- `const { censoConDerecho, … } = datos` es **desestructurar**: saca cada campo a una variable con su nombre.
- `Math.ceil` redondea **hacia arriba**: 6,67 → 7. Si usáramos el redondeo normal, con 20 socios bastarían 7, pero con 19 (6,33) daría 6, que no llega al tercio.
- `Math.max(necesarios, 1)` asegura que nunca baste con 0 personas.
- La función **devuelve un objeto** con todo lo que necesitará el panel: cuántos cuentan, cuántos hacen falta, cuántos faltan y si se alcanza.

### 5.4.3 `src/reglas/mayorias.ts`

**Tipo**: TypeScript (funciones puras)

```ts
import { comprobarEnteroNoNegativo, type Materia, type TipoMayoria } from './tipos'

/** Materias que la LO 1/2002 (art. 12.d) reserva a la mayoría cualificada. */
const MATERIAS_CUALIFICADAS: readonly Materia[] = ['estatutos', 'disolucion', 'bienes', 'remuneracion']

/** Propone el tipo de mayoría según la materia del punto. La secretaría puede cambiarlo si los estatutos lo exigen. */
export function mayoriaSugerida(materia: Materia): TipoMayoria {
  return MATERIAS_CUALIFICADAS.includes(materia) ? 'cualificada' : 'simple'
}

export interface DatosVotacion {
  si: number
  no: number
  abstencion: number
  /** Presentes y representados con derecho a voto al cerrar la votación. */
  presentesYRepresentados: number
  tipo: TipoMayoria
}

export interface ResultadoVotacion {
  aprobado: boolean
  /** Votos a favor que hacían falta como mínimo. */
  votosNecesarios: number
  /** Personas que no votaron, aunque podían. */
  sinVotar: number
  /** Frase lista para el panel y el acta. */
  explicacion: string
}

/**
 * Decide si un acuerdo se aprueba.
 * - Simple: más votos a favor que en contra. Las abstenciones no cuentan.
 * - Cualificada: votos a favor por encima de la mitad de presentes y representados.
 *   Aquí abstenciones y quien no vota cuentan en la práctica como «no a favor».
 */
export function resolverVotacion(datos: DatosVotacion): ResultadoVotacion {
  const { si, no, abstencion, presentesYRepresentados, tipo } = datos
  comprobarEnteroNoNegativo(si, 'Los votos a favor')
  comprobarEnteroNoNegativo(no, 'Los votos en contra')
  comprobarEnteroNoNegativo(abstencion, 'Las abstenciones')
  comprobarEnteroNoNegativo(presentesYRepresentados, 'Los presentes y representados')

  const emitidos = si + no + abstencion
  if (emitidos > presentesYRepresentados) {
    throw new RangeError(
      `Hay más votos (${emitidos}) que presentes y representados (${presentesYRepresentados})`,
    )
  }
  const sinVotar = presentesYRepresentados - emitidos

  if (tipo === 'simple') {
    const votosNecesarios = no + 1
    const aprobado = si > no
    const explicacion = aprobado
      ? `Aprobado por mayoría simple: ${si} a favor frente a ${no} en contra.`
      : si === no
        ? `Rechazado: empate a ${si} entre votos a favor y en contra.`
        : `Rechazado: ${si} a favor frente a ${no} en contra.`
    return { aprobado, votosNecesarios, sinVotar, explicacion }
  }

  // Más de la mitad: con 20 hacen falta 11; con 21, también 11.
  const votosNecesarios = Math.floor(presentesYRepresentados / 2) + 1
  const aprobado = si * 2 > presentesYRepresentados
  const explicacion = aprobado
    ? `Aprobado por mayoría cualificada: ${si} a favor de ${presentesYRepresentados} presentes y representados (hacían falta ${votosNecesarios}).`
    : `Rechazado: la mayoría cualificada exige ${votosNecesarios} votos a favor de ${presentesYRepresentados} presentes y representados, y hubo ${si}.`
  return { aprobado, votosNecesarios, sinVotar, explicacion }
}
```

- `condición ? A : B` es el **operador ternario**: «si se cumple la condición, A; si no, B». Aquí se encadenan dos para elegir entre tres frases.
- `si * 2 > presentesYRepresentados` es lo mismo que «más de la mitad», pero **sin dividir**: así no aparecen decimales. Con 20 presentes, 10 × 2 = 20 no es mayor que 20 (rechazado); 11 × 2 = 22 sí (aprobado).
- `Math.floor` redondea hacia abajo; se usa solo para mostrar cuántos votos hacían falta.
- `explicacion` es la frase que verá la sala y que irá al acta.

### 5.4.4 `src/reglas/delegaciones.ts`

**Tipo**: TypeScript (función pura de validación)

```ts
import type { ReglasAsociacion } from './tipos'

export interface DatosDelegacion {
  representante: { presente: boolean; derechoVoto: boolean; representaYa: number; haDelegado: boolean }
  representado: { presente: boolean; derechoVoto: boolean; haDelegado: boolean }
  mismaPersona: boolean
  reglas: ReglasAsociacion
}

/** Devuelve null si la delegación es válida, o el motivo por el que se rechaza. */
export function motivoRechazoDelegacion(datos: DatosDelegacion): string | null {
  const { representante, representado, mismaPersona, reglas } = datos
  if (mismaPersona) return 'Un socio no puede representarse a sí mismo.'
  if (!representado.derechoVoto) return 'El socio que delega no tiene derecho a voto.'
  if (representado.presente) return 'El socio que delega está presente: debe votar él mismo.'
  if (representado.haDelegado) return 'Ese socio ya ha delegado su voto en otra persona.'
  if (!representante.derechoVoto) return 'El representante no tiene derecho a voto.'
  if (!representante.presente) return 'El representante tiene que estar presente en la asamblea.'
  if (representante.haDelegado) return 'El representante ha delegado su propio voto.'
  if (representante.representaYa >= reglas.maxDelegaciones) {
    return `El representante ya alcanza el límite de ${reglas.maxDelegaciones} representados.`
  }
  return null
}
```

- `boolean` es verdadero/falso.
- `string | null` significa «devuelve un texto **o** nada». `null` = «no hay ningún problema».
- `!` significa «no»: `!representado.derechoVoto` es «el representado NO tiene derecho a voto».
- Las comprobaciones van **una tras otra** y la primera que falla devuelve su motivo. Así la secretaría ve exactamente por qué no se admite.

### 5.4.5 `src/reglas/convocatoria.ts`

**Tipo**: TypeScript (funciones puras con fechas)

```ts
import type { ReglasAsociacion } from './tipos'

const MS_DIA = 24 * 60 * 60 * 1000

/** Días naturales completos entre el envío de la convocatoria y la fecha de la reunión. */
export function diasDeAntelacion(envio: Date, reunion: Date): number {
  const inicio = Date.UTC(envio.getFullYear(), envio.getMonth(), envio.getDate())
  const fin = Date.UTC(reunion.getFullYear(), reunion.getMonth(), reunion.getDate())
  return Math.round((fin - inicio) / MS_DIA)
}

/** Aviso si la convocatoria no respeta la antelación mínima; null si está bien. */
export function avisoAntelacion(envio: Date, reunion: Date, reglas: ReglasAsociacion): string | null {
  const dias = diasDeAntelacion(envio, reunion)
  if (dias >= reglas.diasAntelacionConvocatoria) return null
  return `La convocatoria se envía con ${dias} días de antelación y se exigen al menos ${reglas.diasAntelacionConvocatoria}.`
}

/** Hora mínima de la segunda convocatoria a partir de la primera. */
export function horaMinimaSegunda(primera: Date, reglas: ReglasAsociacion): Date {
  return new Date(primera.getTime() + reglas.minutosEntreConvocatorias * 60 * 1000)
}

/** La secretaría solo puede pasar a segunda convocatoria cuando llega su hora. */
export function puedePasarASegunda(primera: Date, ahora: Date, reglas: ReglasAsociacion): boolean {
  return ahora.getTime() >= horaMinimaSegunda(primera, reglas).getTime()
}
```

- `Date` es el tipo de JavaScript para fechas y horas. Internamente es un número de **milisegundos**.
- `MS_DIA` son los milisegundos de un día (86 400 000).
- `getTime()` da esos milisegundos; sumando `30 × 60 × 1000` se avanza media hora.
- ⚠️ **La trampa del cambio de hora**: el último domingo de marzo el día dura 23 horas. Si restáramos las dos fechas tal cual, saldría 14,96 días y, al redondear hacia abajo, un día menos. Por eso `diasDeAntelacion` se queda solo con **año, mes y día** (`Date.UTC(...)`) y descarta la hora. Hay un test que cruza esa fecha.

### 5.4.6 `src/reglas/index.ts`

**Tipo**: TypeScript (archivo «barril» que reexporta)

```ts
export * from './tipos'
export * from './quorum'
export * from './mayorias'
export * from './delegaciones'
export * from './convocatoria'
```

Gracias a él, desde cualquier pantalla se podrá escribir `import { calcularQuorum, resolverVotacion } from './reglas'` en lugar de importar cada archivo por separado.

## 5.5 Los tests

### Cómo se lee un test

```ts
describe('grupo de pruebas', () => {
  it('lo que debería pasar', () => {
    const r = funcionQueProbamos(datosDeEjemplo)
    expect(r.algo).toBe(valorEsperado)
  })
})
```

| Pieza | Significado |
| --- | --- |
| `describe('…', () => { … })` | Agrupa varios tests con un título. |
| `it('…', () => { … })` | Un test. El texto se lee como una frase: «*it* (ello) debería…». |
| `() => { … }` | Una **función flecha**: un trozo de código que Vitest ejecutará. |
| `expect(x).toBe(y)` | «Espero que x sea exactamente y». |
| `.toEqual(y)` | Igual, pero compara el contenido (útil para fechas y objetos). |
| `.toBeNull()` | Espero que sea `null` (sin problemas). |
| `.not.toBeNull()` | Espero que **no** sea `null` (hay un motivo de rechazo). |
| `.toContain('texto')` | Espero que el texto contenga esa palabra. |
| `expect(() => …).toThrow(RangeError)` | Espero que la función se detenga con un error. |

💡 Los buenos tests prueban sobre todo los **casos límite**: el número justo (7 de 20), uno menos (6), el empate, la mitad exacta… Ahí es donde se cuelan los errores.

### 5.5.1 `src/reglas/quorum.test.ts`

**Tipo**: TypeScript (tests de Vitest)

```ts
import { describe, expect, it } from 'vitest'

import { calcularQuorum } from './quorum'
import { REGLAS_LO_1_2002, type ReglasAsociacion } from './tipos'

const reglas = REGLAS_LO_1_2002

describe('calcularQuorum en primera convocatoria (un tercio)', () => {
  it('con 20 socios hacen falta 7 (6,67 redondeado hacia arriba)', () => {
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 6, representados: 0, convocatoria: 'primera', reglas })
    expect(r.necesarios).toBe(7)
    expect(r.alcanzado).toBe(false)
    expect(r.faltan).toBe(1)
  })

  it('los representados cuentan igual que los presentes', () => {
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 5, representados: 2, convocatoria: 'primera', reglas })
    expect(r.computables).toBe(7)
    expect(r.alcanzado).toBe(true)
    expect(r.faltan).toBe(0)
  })

  it('con un censo divisible exacto basta con el tercio justo', () => {
    const r = calcularQuorum({ censoConDerecho: 21, presentes: 7, representados: 0, convocatoria: 'primera', reglas })
    expect(r.necesarios).toBe(7)
    expect(r.alcanzado).toBe(true)
  })

  it('respeta la fracción que fijen los estatutos (por ejemplo, la mitad)', () => {
    const mitad: ReglasAsociacion = { ...reglas, quorumPrimera: { numerador: 1, denominador: 2 } }
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 9, representados: 0, convocatoria: 'primera', reglas: mitad })
    expect(r.necesarios).toBe(10)
    expect(r.alcanzado).toBe(false)
  })
})

describe('calcularQuorum en segunda convocatoria (cualquier número)', () => {
  it('basta con una persona con las reglas por defecto', () => {
    const r = calcularQuorum({ censoConDerecho: 20, presentes: 1, representados: 0, convocatoria: 'segunda', reglas })
    expect(r.necesarios).toBe(1)
    expect(r.alcanzado).toBe(true)
  })

  it('sin nadie no hay asamblea, aunque el mínimo configurado sea 0', () => {
    const r = calcularQuorum({
      censoConDerecho: 20, presentes: 0, representados: 0, convocatoria: 'segunda',
      reglas: { ...reglas, quorumSegundaMinimo: 0 },
    })
    expect(r.necesarios).toBe(1)
    expect(r.alcanzado).toBe(false)
  })

  it('aplica un mínimo propio de los estatutos', () => {
    const r = calcularQuorum({
      censoConDerecho: 20, presentes: 4, representados: 0, convocatoria: 'segunda',
      reglas: { ...reglas, quorumSegundaMinimo: 5 },
    })
    expect(r.alcanzado).toBe(false)
  })
})

describe('calcularQuorum rechaza datos imposibles', () => {
  it('más asistentes que censo', () => {
    expect(() =>
      calcularQuorum({ censoConDerecho: 5, presentes: 5, representados: 1, convocatoria: 'primera', reglas }),
    ).toThrow(RangeError)
  })

  it('números negativos o decimales', () => {
    expect(() =>
      calcularQuorum({ censoConDerecho: 5, presentes: -1, representados: 0, convocatoria: 'primera', reglas }),
    ).toThrow(RangeError)
    expect(() =>
      calcularQuorum({ censoConDerecho: 5.5, presentes: 1, representados: 0, convocatoria: 'primera', reglas }),
    ).toThrow(RangeError)
  })
})
```

- `{ ...reglas, quorumPrimera: … }` es el **operador de propagación**: copia todas las reglas y cambia solo una. Así simulamos unos estatutos distintos sin tocar los de la ley.

### 5.5.2 `src/reglas/mayorias.test.ts`

**Tipo**: TypeScript (tests de Vitest)

```ts
import { describe, expect, it } from 'vitest'

import { mayoriaSugerida, resolverVotacion } from './mayorias'

describe('mayoriaSugerida', () => {
  it('propone mayoría cualificada para las cuatro materias de la LO 1/2002', () => {
    expect(mayoriaSugerida('estatutos')).toBe('cualificada')
    expect(mayoriaSugerida('disolucion')).toBe('cualificada')
    expect(mayoriaSugerida('bienes')).toBe('cualificada')
    expect(mayoriaSugerida('remuneracion')).toBe('cualificada')
  })

  it('propone mayoría simple para lo demás', () => {
    expect(mayoriaSugerida('ordinaria')).toBe('simple')
  })
})

describe('resolverVotacion con mayoría simple', () => {
  it('aprueba con más votos a favor que en contra', () => {
    const r = resolverVotacion({ si: 8, no: 5, abstencion: 3, presentesYRepresentados: 16, tipo: 'simple' })
    expect(r.aprobado).toBe(true)
    expect(r.votosNecesarios).toBe(6)
  })

  it('las abstenciones no cuentan: 3 a 2 con 10 abstenciones se aprueba', () => {
    const r = resolverVotacion({ si: 3, no: 2, abstencion: 10, presentesYRepresentados: 15, tipo: 'simple' })
    expect(r.aprobado).toBe(true)
  })

  it('el empate rechaza', () => {
    const r = resolverVotacion({ si: 5, no: 5, abstencion: 0, presentesYRepresentados: 10, tipo: 'simple' })
    expect(r.aprobado).toBe(false)
    expect(r.explicacion).toContain('empate')
  })

  it('cuenta quién no ha votado', () => {
    const r = resolverVotacion({ si: 5, no: 2, abstencion: 1, presentesYRepresentados: 12, tipo: 'simple' })
    expect(r.sinVotar).toBe(4)
  })
})

describe('resolverVotacion con mayoría cualificada', () => {
  it('exactamente la mitad NO basta: 10 de 20 se rechaza', () => {
    const r = resolverVotacion({ si: 10, no: 2, abstencion: 8, presentesYRepresentados: 20, tipo: 'cualificada' })
    expect(r.aprobado).toBe(false)
    expect(r.votosNecesarios).toBe(11)
  })

  it('11 de 20 se aprueba', () => {
    const r = resolverVotacion({ si: 11, no: 9, abstencion: 0, presentesYRepresentados: 20, tipo: 'cualificada' })
    expect(r.aprobado).toBe(true)
  })

  it('con número impar: 11 de 21 se aprueba y 10 no', () => {
    expect(resolverVotacion({ si: 11, no: 0, abstencion: 0, presentesYRepresentados: 21, tipo: 'cualificada' }).aprobado).toBe(true)
    expect(resolverVotacion({ si: 10, no: 0, abstencion: 0, presentesYRepresentados: 21, tipo: 'cualificada' }).aprobado).toBe(false)
  })

  it('quien no vota cuenta en contra en la práctica: 9 a 1 con 20 presentes se rechaza', () => {
    const r = resolverVotacion({ si: 9, no: 1, abstencion: 0, presentesYRepresentados: 20, tipo: 'cualificada' })
    expect(r.aprobado).toBe(false)
    expect(r.sinVotar).toBe(10)
  })
})

describe('resolverVotacion rechaza datos imposibles', () => {
  it('más votos que presentes y representados', () => {
    expect(() => resolverVotacion({ si: 5, no: 5, abstencion: 1, presentesYRepresentados: 10, tipo: 'simple' })).toThrow(RangeError)
  })

  it('votos negativos', () => {
    expect(() => resolverVotacion({ si: -1, no: 0, abstencion: 0, presentesYRepresentados: 10, tipo: 'simple' })).toThrow(RangeError)
  })
})
```

### 5.5.3 `src/reglas/delegaciones.test.ts`

**Tipo**: TypeScript (tests de Vitest)

```ts
import { describe, expect, it } from 'vitest'

import { motivoRechazoDelegacion, type DatosDelegacion } from './delegaciones'
import { REGLAS_LO_1_2002 } from './tipos'

function datos(cambios: Partial<{ [K in keyof DatosDelegacion]: Partial<DatosDelegacion[K]> }> = {}): DatosDelegacion {
  return {
    representante: { presente: true, derechoVoto: true, representaYa: 0, haDelegado: false, ...cambios.representante },
    representado: { presente: false, derechoVoto: true, haDelegado: false, ...cambios.representado },
    mismaPersona: (cambios.mismaPersona as boolean | undefined) ?? false,
    reglas: { ...REGLAS_LO_1_2002, ...cambios.reglas },
  }
}

describe('motivoRechazoDelegacion', () => {
  it('acepta una delegación normal', () => {
    expect(motivoRechazoDelegacion(datos())).toBeNull()
  })

  it('acepta hasta el límite y rechaza la siguiente', () => {
    expect(motivoRechazoDelegacion(datos({ representante: { representaYa: 1 } }))).toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { representaYa: 2 } }))).toContain('límite de 2')
  })

  it('respeta un límite distinto configurado por la asociación', () => {
    expect(motivoRechazoDelegacion(datos({ representante: { representaYa: 2 }, reglas: { maxDelegaciones: 3 } }))).toBeNull()
  })

  it('rechaza los casos que no tienen sentido legal', () => {
    expect(motivoRechazoDelegacion(datos({ mismaPersona: true }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representado: { derechoVoto: false } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representado: { presente: true } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representado: { haDelegado: true } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { presente: false } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { derechoVoto: false } }))).not.toBeNull()
    expect(motivoRechazoDelegacion(datos({ representante: { haDelegado: true } }))).not.toBeNull()
  })
})
```

- `datos(…)` es una **función de ayuda** que fabrica una delegación válida y deja cambiar solo lo que interesa en cada test. Así cada línea prueba un único motivo de rechazo.
- `Partial<…>` es un tipo de TypeScript que significa «todos los campos son opcionales».
- `??` significa «si lo de la izquierda no existe, usa lo de la derecha».

### 5.5.4 `src/reglas/convocatoria.test.ts`

**Tipo**: TypeScript (tests de Vitest)

```ts
import { describe, expect, it } from 'vitest'

import { avisoAntelacion, diasDeAntelacion, horaMinimaSegunda, puedePasarASegunda } from './convocatoria'
import { REGLAS_LO_1_2002 } from './tipos'

const reglas = REGLAS_LO_1_2002

describe('antelación de la convocatoria (15 días)', () => {
  it('cuenta días naturales', () => {
    expect(diasDeAntelacion(new Date(2027, 0, 1), new Date(2027, 0, 16))).toBe(15)
  })

  it('15 días es suficiente', () => {
    expect(avisoAntelacion(new Date(2027, 0, 1, 20), new Date(2027, 0, 16, 9), reglas)).toBeNull()
  })

  it('14 días genera un aviso', () => {
    expect(avisoAntelacion(new Date(2027, 0, 2), new Date(2027, 0, 16), reglas)).toContain('14 días')
  })

  it('funciona al cruzar el cambio de hora de marzo', () => {
    expect(diasDeAntelacion(new Date(2027, 2, 20), new Date(2027, 3, 4))).toBe(15)
  })
})

describe('paso a segunda convocatoria', () => {
  const primera = new Date(2027, 0, 16, 18, 0)

  it('la segunda es 30 minutos después por defecto', () => {
    expect(horaMinimaSegunda(primera, reglas)).toEqual(new Date(2027, 0, 16, 18, 30))
  })

  it('no se puede pasar antes de tiempo, sí a la hora', () => {
    expect(puedePasarASegunda(primera, new Date(2027, 0, 16, 18, 29), reglas)).toBe(false)
    expect(puedePasarASegunda(primera, new Date(2027, 0, 16, 18, 30), reglas)).toBe(true)
  })
})
```

⚠️ **Los meses en JavaScript empiezan en 0**: `new Date(2027, 0, 16)` es el 16 de **enero**, y `new Date(2027, 2, 20)` el 20 de **marzo**. Es un error clásico.

## 5.6 Ejecutar los tests

```powershell
npm test
```

Resultado esperado (resumen):

```text
 Test Files  4 passed (4)
      Tests  31 passed (31)
```

Para ver el nombre de cada test, uno por línea:

```powershell
npx vitest run --reporter=verbose
```

![Detalle de los tests del quórum](img/tests-detalle.png)

Y para trabajar con los tests repitiéndose solos mientras editas:

```powershell
npm run test:watch
```

### Cómo se ve un test que falla

Para aprender a leer un fallo, escribimos a propósito un test equivocado: «con 20 socios harían falta 6» (el error de redondear hacia abajo). Vitest lo marca en rojo y explica la diferencia:

![Un test que falla](img/test-falla.png)

Cómo leerlo:

- `× ejemplo de test que falla…`: qué test ha fallado.
- `expected 7 to be 6`: la función devolvió **7** y el test esperaba **6**.
- `- Expected` / `+ Received`: lo esperado (`-`) frente a lo recibido (`+`).
- `ejemplo-fallo.test.ts:8:24` y las líneas de código con `^`: el archivo, la línea y la columna exactas.

Aquí el test era el que estaba mal (la ley pide 7), así que lo borramos. Cuando el que esté mal sea el código, se corrige el código y se vuelve a lanzar `npm test` hasta verlo todo en verde.

## 5.7 Comprobar que todo lo demás sigue bien

Antes de guardar en Git, siempre las tres comprobaciones:

```powershell
npm test
```

```powershell
npm run build
```

```powershell
npm run lint
```

- `npm run build` compila con TypeScript (encuentra errores de tipos) y genera la web en `dist/`. Debe terminar con `✓ built in …`.
- `npm run lint` revisa el código con oxlint. Si no muestra avisos, está limpio.

## 5.8 Documentar y guardar en GitHub

1. En `README.md` marcamos el hito 2 como **Hecho**, explicamos el motor de reglas en la arquitectura y añadimos `npm test` y `npm run test:watch` a la lista de comandos.
2. En `DECISIONES.md` anotamos las decisiones de este hito (enteros en lugar de decimales, redondeo hacia arriba, mayoría estricta, cambio de hora…).
3. Commit y subida (ver capítulo 3). Recuerda que en este ordenador `git` es el de GitHub Desktop:

```powershell
$git = "C:\Users\Lu\AppData\Local\GitHubDesktop\app-3.5.5\resources\app\git\cmd\git.exe"
```

```powershell
& $git add -A
```

```powershell
& $git commit -m "Hito 2: motor de reglas de quórum, mayorías y delegaciones con tests"
```

```powershell
& $git push
```

💡 La ruta de GitHub Desktop cambia con cada actualización (`app-3.5.5`). Si falla, busca la carpeta `app-…` más reciente en `C:\Users\Lu\AppData\Local\GitHubDesktop\`.

## 5.9 Capturas de la terminal para el manual

Las imágenes de este capítulo se han hecho con un pequeño script que convierte la salida de un comando en una captura con aspecto de terminal.

**Archivo** `scripts/captura-terminal.mjs` · **Tipo**: JavaScript (script de Node.js)

Lee el texto que le llega por la **tubería** (`|`, que pasa la salida de un comando a otro), lo pinta en una página con fondo oscuro y la fotografía con el Edge instalado, igual que `npm run capturas` (capítulo 4).

Uso (en PowerShell se lanza a través de `cmd /c` para que las tildes y los símbolos ✓ lleguen bien por la tubería):

```powershell
$env:NO_COLOR = '1'
```

```powershell
cmd /c "npm test 2>&1 | node scripts/captura-terminal.mjs tests-ok"
```

- `$env:NO_COLOR = '1'` pide a Vitest que no use códigos de color (el script ya colorea lo importante).
- `2>&1` junta los mensajes normales y los de error.
- `tests-ok` es el nombre de la imagen: se guarda en `docs/manual/img/tests-ok.png`.

⚠️ **Problema que tuvimos**: PowerShell 5.1, al pasar texto de un programa a otro con `|`, lo convierte a otra codificación y las tildes y los ✓ salen como `?`. Con `cmd /c "…"` la tubería la hace `cmd`, que pasa los bytes tal cual.
