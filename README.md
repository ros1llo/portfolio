# Portfolio de Álvaro Rosillo

Una sola idea: una web son puntos de luz. Los mismos puntos forman el retrato, las capturas de los proyectos, los iconos y el saludo del final, y viajan de una sección a otra con el scroll. Hecho con React, Vite y WebGL 2 sin librerías 3D.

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
- `src/components/`: el HTML de cada sección. `data-scene` marca una sección y `data-dots` el hueco donde se colocan los puntos.
- `src/dots/shapes.js`: convierte fotos, textos e iconos en listas de puntos.
- `src/dots/engine.js`: lee el scroll y decide qué figura toca.
- `src/dots/renderer.js`: dibuja los puntos con la tarjeta gráfica.
- `src/dots/palettes.js`: colores de cada sección en claro y en oscuro.
- `src/styles/`: CSS.

## Añadir un proyecto

1. Añade un objeto a `projects` en `portfolio.json`. El orden del array es el orden en la web.
2. Pon su captura (1440 × 960, `.webp`) en `public/projects/`.
3. Añade su fondo y su tinta en `src/dots/palettes.js`, con el mismo `id`.

## Accesibilidad

Con "reducir movimiento" activado no hay scroll suave, oleaje ni viaje de puntos. Sin WebGL se ven las fotos normales.
