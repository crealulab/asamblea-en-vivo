// Música de fondo ORIGINAL para el vídeo de la demo, generada por código (sin muestras ni derechos de terceros).
// Lo-fi tranquilo a 92 BPM: cuatro acordes (Do - La m - Fa - Sol) con pads, un bajo sencillo,
// un arpegio suave y un ritmo muy discreto. Escribe un WAV estéreo de 44,1 kHz.
//
//   node scripts/musica-fondo.mjs <segundos> <salida.wav>
//
// El volumen final (unos -20 LUFS) y los fundidos se ajustan al mezclar con ffmpeg (docs/video/narracion.md).
import { writeFileSync } from 'node:fs'

const duracion = Number(process.argv[2] ?? 150)
const salida = process.argv[3] ?? 'musica-fondo.wav'
const FS = 44100
const BPM = 92
const PULSO = 60 / BPM
const COMPAS = 4 * PULSO

const nota = (midi) => 440 * 2 ** ((midi - 69) / 12)
// Do mayor 7, La menor 7, Fa mayor 7, Sol 6: acordes abiertos y suaves.
const ACORDES = [
  { bajo: 36, notas: [60, 64, 67, 71] },
  { bajo: 33, notas: [57, 60, 64, 67] },
  { bajo: 29, notas: [57, 60, 65, 69] },
  { bajo: 31, notas: [59, 62, 67, 64] },
]

const n = Math.floor(duracion * FS)
const izq = new Float32Array(n)
const der = new Float32Array(n)

// Ruido determinista (siempre el mismo resultado).
let semilla = 12345
const ruido = () => ((semilla = (semilla * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1

let filtroRuido = 0
for (let i = 0; i < n; i++) {
  const t = i / FS
  const ac = ACORDES[Math.floor(t / COMPAS) % 4]
  const enCompas = t % COMPAS
  // Pad: dos osciladores ligeramente desafinados por nota, con un vaivén lento de volumen.
  let pad = 0
  for (const m of ac.notas) {
    const f = nota(m)
    pad += Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 1.003 * t + 1)
  }
  const ataque = Math.min(1, enCompas / 0.6) // suaviza el cambio de acorde
  pad *= 0.018 * ataque * (0.85 + 0.15 * Math.sin(2 * Math.PI * t / 7))
  // Bajo: la fundamental en los pulsos 1 y 3, con caída suave.
  const enMedio = t % (2 * PULSO)
  const bajo = 0.12 * Math.sin(2 * Math.PI * nota(ac.bajo) * t) * Math.exp(-2.2 * enMedio)
  // Arpegio: una nota del acorde cada corchea, una octava arriba, muy bajo.
  const corchea = PULSO / 2
  const idx = Math.floor(t / corchea) % 8
  const arpNota = ac.notas[[0, 1, 2, 3, 2, 1, 2, 3][idx]] + 12
  const enCorchea = t % corchea
  const arp = 0.035 * Math.sin(2 * Math.PI * nota(arpNota) * t) * Math.exp(-7 * enCorchea)
  // Ritmo discreto: bombo grave en 1 y 3, chasquido de ruido filtrado en 2 y 4.
  const enPulso = t % PULSO
  const pulso = Math.floor(t / PULSO) % 4
  let ritmo = 0
  if (pulso === 0 || pulso === 2) ritmo += 0.18 * Math.sin(2 * Math.PI * (55 + 60 * Math.exp(-30 * enPulso)) * enPulso) * Math.exp(-9 * enPulso)
  filtroRuido = 0.7 * filtroRuido + 0.3 * ruido()
  if (pulso === 1 || pulso === 3) ritmo += 0.05 * (ruido() - filtroRuido) * Math.exp(-25 * enPulso)
  ritmo += 0.012 * (ruido() - filtroRuido) * Math.exp(-40 * (t % corchea)) // charles muy suave
  const comun = pad + bajo + ritmo
  izq[i] = comun + arp * 0.8
  der[i] = comun + arp * 1.2
}

// Normaliza a -3 dBFS de pico (sin clipping) y escribe el WAV de 16 bits.
let pico = 0
for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(izq[i]), Math.abs(der[i]))
const escala = 0.707 / pico
const datos = Buffer.alloc(44 + n * 4)
datos.write('RIFF', 0)
datos.writeUInt32LE(36 + n * 4, 4)
datos.write('WAVEfmt ', 8)
datos.writeUInt32LE(16, 16)
datos.writeUInt16LE(1, 20)
datos.writeUInt16LE(2, 22)
datos.writeUInt32LE(FS, 24)
datos.writeUInt32LE(FS * 4, 28)
datos.writeUInt16LE(4, 32)
datos.writeUInt16LE(16, 34)
datos.write('data', 36)
datos.writeUInt32LE(n * 4, 40)
for (let i = 0; i < n; i++) {
  datos.writeInt16LE(Math.round(izq[i] * escala * 32767), 44 + i * 4)
  datos.writeInt16LE(Math.round(der[i] * escala * 32767), 46 + i * 4)
}
writeFileSync(salida, datos)
console.log(`Música original: ${duracion} s, ${BPM} BPM → ${salida}`)
