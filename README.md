# Portfolio de Álvaro Rosillo

Portfolio personal hecho con React y Vite. Tema claro y oscuro, animaciones ligadas al scroll y formulario de contacto.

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
- `src/components/`: un componente y su CSS por sección.
- `src/hooks/`: tema, scroll suave (Lenis) y progreso de scroll.
- `public/projects/` y `public/skills/`: capturas e imágenes.

## Añadir un proyecto

Añade un objeto a `projects.items` en `portfolio.json` y su captura (960 × 640, `.webp`) en `public/projects/`. El orden del array es el orden en la web.

## Créditos

La tarjeta del inicio está basada en el ProfileCard de [React Bits](https://reactbits.dev).
