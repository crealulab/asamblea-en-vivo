# Narración del vídeo de demostración (2:37)

El vídeo se entiende sin sonido: cada escena lleva su subtítulo. Este texto es para quien quiera ponerle voz. Los tiempos son los del vídeo final (`asamblea-en-vivo-demo.mp4`, 1920x1080, fuera del repositorio). Las escenas de espera van aceleradas (ensayo y delegaciones ×1,8, votación ×1,6, acta ×1,3).

Para grabarlo de nuevo: con `npm run dev` arrancado (no hace falta ffmpeg: el montaje lo hace Edge con WebCodecs), `node scripts/grabar-video.mjs grabar --reiniciar --reiniciar-al-final` y después `node scripts/grabar-video.mjs montar`. Ojo: `--reiniciar` borra las asambleas de prueba de la asociación de demostración.

**Música**: original, generada por código con `scripts/musica-fondo.mjs`. Es un lo-fi suave a 92 BPM, con cuatro acordes (Do, La m, Fa, Sol), pads, bajo, arpegio y un ritmo discreto. No usa muestras ni pistas de terceros, así que no tiene derechos de autor ajenos. Se mezcla a unos -20 LUFS, con fundido de entrada de 2 s y de salida de 3 s:

```powershell
node scripts/musica-fondo.mjs 160 musica.wav
ffmpeg -i asamblea-en-vivo-demo-sin-musica.mp4 -i musica.wav -map 0:v -map 1:a -c:v copy -af "atrim=0:157,afade=t=in:d=2,afade=t=out:st=154:d=3,loudnorm=I=-20:TP=-2" -c:a aac -b:a 160k -shortest asamblea-en-vivo-demo.mp4
```

También se entrega la versión sin música.

| Tiempo | En pantalla | Narración |
| --- | --- | --- |
| 0:00 | Título: «Asamblea en vivo» | Esto es Asamblea en vivo: la asamblea de tu asociación, en directo y sin papeles. |
| 0:05 | Portada | En una asamblea se pierde media hora contando quién hay, quién representa a quién y cuántos votos hay. Y después alguien tarda una semana en escribir el acta. |
| 0:12 | Tarjetas y correo de convocatoria | Cada socio tiene un código personal de seis caracteres para esta asamblea. Le llega impreso en una tarjeta o en el email de la convocatoria: la secretaría marca la asamblea como convocada y la app manda el correo a todo el censo. |
| 0:36 | Móvil de Ana | Ana no puede ir. Abre el enlace, pulsa «No puedo ir», escribe su código, busca a Fermín y le autoriza a votar por ella. Queda registrado con fecha y hora. |
| 0:54 | Proyección con el QR y el móvil de Fermín | El día de la asamblea, Fermín escanea el QR de la pantalla y escribe su código. Sin descargar nada ni crear cuentas. Su móvil ya le dice que representa a Ana. |
| 1:05 | Proyección: llegan socios | Hoy no tenemos a veinte socios en la sala, así que ensayamos. El modo ensayo simula llegadas con las mismas reglas que una asamblea real, y el quórum se calcula en directo. |
| 1:16 | Sala: delegaciones | La secretaría ve todas las delegaciones: la de Ana, hecha desde el móvil, y las de papel. El máximo de representados de los estatutos lo comprueba la base de datos. |
| 1:24 | Proyección y móvil: votación | Abrimos la votación. Fermín vota por él y por Ana desde su móvil. La pantalla solo enseña cuántos han votado: el voto es secreto de verdad. |
| 1:36 | Proyección: resultado animado | Al cerrar, las barras crecen y aparece el resultado, con la mayoría que toca. |
| 1:50 | Proyección y móvil: turno de palabra | Fermín pide la palabra desde el móvil. La secretaría se la da, y el cronómetro sale en la pantalla grande para que todos vean el tiempo. |
| 2:05 | Acta con QR | El acta se escribe sola con lo que la app ha registrado: asistentes, delegaciones, votos y mayorías. No graba la sesión: la secretaría solo resume lo que se dijo en cada punto. Al hacerla definitiva lleva un código y un QR. |
| 2:21 | Móvil: «Acta auténtica» | Cualquiera puede comprobar con el QR que el acta es auténtica y que nadie la ha tocado, sin ver ningún dato personal. |
| 2:31 | Cierre: lema y dirección | Asamblea en vivo: menos cuentas a mano, actas en minutos y privacidad desde el diseño. Pruébala en asamblea-en-vivo.netlify.app. |

Consejos para grabar la voz: habla despacio (unas 140 palabras por minuto), deja medio segundo de silencio entre escenas y graba en un sitio sin eco. Puedes unir voz y vídeo con cualquier editor (por ejemplo Clipchamp, que viene con Windows).
