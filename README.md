# Portfolio de Álvaro Rosillo

Un solo objeto rodado como un anuncio de producto: una placa de cristal que enseña el retrato, los píxeles de cerca, las webs hechas y, al abrirse, las capas de una web. La cámara avanza con el scroll. Hecho con React, Vite y WebGL 2 sin librerías 3D.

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
- `src/components/`: el HTML de cada sección. `data-scene` marca una sección y `data-stage` el hueco donde se encaja la placa.
- `src/film/shots.js`: el plano de cada sección (giro, altura de la cámara, tamaño).
- `src/film/engine.js`: lee el scroll y pasa de un plano a otro.
- `src/film/shaders.js`: el cristal, los focos, la mesa y los píxeles.
- `src/film/images.js`: la portada, los mensajes y las cuatro capas.
- `src/film/renderer.js`: habla con la tarjeta gráfica.
- `src/styles/`: CSS.

## Añadir un proyecto

1. Añade un objeto a `projects` en `portfolio.json`. El orden del array es el orden en la web.
2. En `public/projects/` pon `id.webp` (1440 × 960) y `id-web.webp`, la web entera a 1280 px de ancho y como mucho 4096 de alto.
3. Añade su plano en `src/film/shots.js`, con el mismo `id`.

## Cambiar la foto

`retrato.webp` y `relieve.webp` van en pareja: el segundo guarda el volumen de la cara (orientación de la piel en rojo y verde, profundidad en azul). Si cambias la foto hay que volver a sacar el relieve.

## Accesibilidad

Con "reducir movimiento" activado la cámara cambia de plano por corte. Sin WebGL se ven las fotos normales. En equipos lentos la escena baja de resolución mientras se mueve y vuelve a toda en cuanto se para.
