# Instagram de Sameeeish

Calendario y contenido de las primeras 30 publicaciones (20 oct – 23 nov 2026).

- `calendar.mjs` — fuente única: fecha, formato, textos, caption, hashtags, guiones y notas de cada post.
- `render.mjs` — genera las imágenes y Reels en `out/` (Playwright + ffmpeg). `node render.mjs` para todo, `node render.mjs 4 11` para posts concretos.
- `motion.mjs` — los Reels animados: intro, revelación en chat y rapid fire.
- `package.mjs` — arma el ZIP organizado por fecha (una carpeta por día con archivos, `caption.txt` e `instrucciones.txt`): `node package.mjs salida.zip`.
- `build-page.mjs` — genera `index.html`, la página del calendario con vistas previas y captions para copiar.
- `fonts/` — Fraunces y Nunito, las tipografías del sitio.

Sistema visual: un fondo plano por formato, texto en tinta y lavanda como único acento.
Carruseles en papel (`#f7f6f2`), Reels en tinta (`#181820`), posts sueltos en lavanda (`#c9c3f4`).

Para cambiar un texto: edita `calendar.mjs`, corre `node render.mjs <n>` y luego `node build-page.mjs`.

## Reels con video real

`stock-reel.mjs` arma Reels con clips de video reales cortados al ritmo de la música,
un zoom de impacto en cada corte y el texto animado encima.

- Clips y música: [Mixkit](https://mixkit.co) (licencia gratuita, uso comercial, sin atribución).
- Captura de la app: sameeeish.com en tamaño celular (Playwright).
- Los archivos de video y música no se guardan en git por tamaño; el script dice qué IDs usa.
- Uso: `node stock-reel.mjs <carpeta-media> <salida.mp4>` (la carpeta lleva `hd/`, `music/` y `app/home.png`).
- Resultado de la primera prueba: `out/extras/couples-rapid-fire-real.mp4`.
