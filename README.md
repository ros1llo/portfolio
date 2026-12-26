# Portfolio de Álvaro Rosillo

Empieza sentado delante de un escritorio. Al bajar, la cámara sube hasta verlo desde arriba. A partir de ahí, cada proyecto es una mesa vista desde arriba con objetos reales revueltos. Al bajar se ordenan solos hasta formar la web de ese negocio. Hecho con React, Vite y canvas 2D, sin 3D ni librerías de animación.

## Arrancarlo

```bash
npm install
npm run dev
```

El formulario usa [Web3Forms](https://web3forms.com). Para que funcione en local, crea un archivo `.env.local` en la raíz:

```
VITE_WEB3FORMS_KEY=tu-clave
```

En Vercel, la misma variable va en **Settings → Environment Variables**.

## Dónde está cada cosa

- `src/data/portfolio.json`: todos los textos, proyectos y enlaces.
- `src/mesa/scenes.js`: cómo está de revuelta cada mesa (sitio, giro y tamaño de cada objeto, en ordenador y en móvil).
- `src/mesa/table.js`: lee el scroll y dibuja los objetos, sus sombras y la web final.
- `src/mesa/desk.js`: el inicio. Dibuja el fotograma que toca según el scroll, mantiene el nombre pegado a la pantalla del monitor y encoge el escritorio hasta su marco.
- `src/mesa/screenCorners.json`: las cuatro esquinas de la pantalla del monitor en cada fotograma. Si cambia el vídeo, hay que volver a medirlas.
- `src/mesa/film.js`: el vídeo del escritorio, fotograma a fotograma según el scroll. Baja primero unos pocos y luego el resto.
- `src/mesa/pieces.js`: carga las fotos de los objetos.
- `src/hooks/useTable.js`: une una sección de React con su mesa.
- `src/styles/tables.css`: el color de cada mesa y dónde va cada texto.
- `public/mesa/escritorio/`: los fotogramas, apaisados (`ancho`, 121) y verticales (`alto`, 61).
- `public/mesa/`: por cada mesa, `id.webp` (los objetos recortados en una sola imagen), `id-sombra.webp` (sus sombras) e `id.json` (`s`: dónde está en la imagen, `b`: dónde está su sombra, `r`: dónde acaba, en una web de 2400 × 1600).

## Añadir un proyecto

1. Añade un objeto a `projects` en `portfolio.json`. El orden del array es el orden en la web.
2. En `public/projects/` pon `id.webp` (1440 × 960) y `id-web.webp`, la web entera a 1280 px de ancho.
3. Prepara los tres archivos de `public/mesa/` y coloca sus objetos en `src/mesa/scenes.js`.
4. Dale un color en `src/styles/tables.css` (`.table-id`).

## Accesibilidad

Con "reducir movimiento" activado no hay viaje: la mesa está revuelta o ya ordenada, y del vídeo solo se carga la primera imagen. Los objetos son decoración y todo el texto es HTML normal. Si las fotos no cargan, se ve la captura de la web.
