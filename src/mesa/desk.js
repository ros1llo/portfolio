import createFilm from "./film";
import corners from "./screenCorners.json";

const clamp = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (value) => {
  const t = clamp(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// Momentos del scroll, de 0 a 1: sube la cámara y luego la mesa se aparta para el texto
const TIMES = { filmEnd: 0.56, shrink: 0.58, shrinkEnd: 0.8, text: 0.74 };
const CORNER = 14;
const SCREEN = { width: 1000, height: 500 }; // tamaño del texto del monitor antes de deformarlo

// Matriz CSS que lleva un rectángulo a cuatro esquinas cualquiera, con su perspectiva
function matchCorners([a, b, c, d]) {
  const dx1 = b[0] - c[0];
  const dx2 = d[0] - c[0];
  const dy1 = b[1] - c[1];
  const dy2 = d[1] - c[1];
  const sx = a[0] - b[0] + c[0] - d[0];
  const sy = a[1] - b[1] + c[1] - d[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  const { width, height } = SCREEN;
  const values = [
    (b[0] - a[0] + g * b[0]) / width, (b[1] - a[1] + g * b[1]) / width, 0, g / width,
    (d[0] - a[0] + h * d[0]) / height, (d[1] - a[1] + h * d[1]) / height, 0, h / height,
    0, 0, 1, 0,
    a[0], a[1], 0, 1,
  ];
  return `matrix3d(${values.map((value) => value.toFixed(7)).join(",")})`;
}

// El inicio: un vídeo del escritorio movido por el scroll, con texto de verdad en el monitor
function createDesk({ canvas, section, frame, screen, onStage }) {
  const context = canvas.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let film = null;
  let shape = "";
  let size = null;
  let visible = true;
  let request = 0;
  let last = "";
  let stage = "";
  let destroyed = false;

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const view = canvas.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    size = { width, height, ratio, frame: { x: box.left - view.left, y: box.top - view.top, w: box.width, h: box.height } };

    // Hay un vídeo apaisado y otro vertical para móviles
    const nextShape = width / height < 0.8 ? "tall" : "wide";
    if (nextShape !== shape) {
      film?.close();
      shape = nextShape;
      section.dataset.shape = shape;
      film = createFilm({ shape, still: reduced, onReady: refresh, onError: showPlain });
    }
    refresh();
  }

  // Sin imágenes no hay monitor: el texto pasa a ir suelto, colocado desde el CSS
  function showPlain() {
    film = null;
    section.dataset.plain = "";
    screen.removeAttribute("style");
  }

  // Dónde cae la imagen entera para cubrir un hueco
  function cover(box, anchor) {
    const aspect = shape === "tall" ? 9 / 16 : 16 / 9;
    const w = Math.max(box.w, box.h * aspect);
    const h = w / aspect;
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) * anchor, w, h };
  }

  // Pega el texto al monitor: screenCorners.json guarda sus esquinas en cada fotograma
  function placeScreen(number, image) {
    const points = corners[shape][number];
    // Se apaga según aparece el reflejo de la mesa en el cristal
    const done = number / (corners[shape].length - 1);
    screen.style.opacity = clamp((1 - done) / 0.35);
    screen.style.visibility = points ? "" : "hidden";
    if (points) screen.style.transform = matchCorners(points.map(([x, y]) => [image.x + x * image.w, image.y + y * image.h]));
  }

  function draw(p) {
    const { width, height, ratio } = size;
    const t = ease((p - TIMES.shrink) / (TIMES.shrinkEnd - TIMES.shrink));
    const box = {
      x: mix(0, size.frame.x, t),
      y: mix(0, size.frame.y, t),
      w: mix(width, size.frame.w, t),
      h: mix(height, size.frame.h, t),
    };
    const image = cover(box, mix(0.2, 0.5, t));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const current = film?.get(p / TIMES.filmEnd);
    // Mientras baja la primera imagen el texto ya va en su sitio
    if (film) placeScreen(current ? current.number : 0, image);
    if (!current) return;
    context.save();
    if (t > 0) {
      context.beginPath();
      context.roundRect(box.x, box.y, box.w, box.h, CORNER * t);
      context.clip();
    }
    context.drawImage(current.image, image.x, image.y, image.w, image.h);
    context.restore();
  }

  function tick() {
    request = 0;
    if (!visible || destroyed) return;
    const box = section.getBoundingClientRect();
    const distance = box.height - size.height;
    const inside = distance > 0 ? clamp(-box.top / distance) : 0;
    // Con "reducir movimiento" no hay viaje: o de frente o ya desde arriba
    const p = reduced ? (inside < 0.4 ? 0 : 1) : inside;
    const key = p.toFixed(5);
    if (key !== last) {
      last = key;
      draw(p);
    }
    const nextStage = p > TIMES.text ? "web" : p > 0.02 ? "order" : "loose";
    if (nextStage !== stage) {
      stage = nextStage;
      onStage(stage);
    }
  }

  function wake() {
    if (!request && visible) request = requestAnimationFrame(tick);
  }

  function refresh() {
    last = "";
    wake();
  }

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  const resizer = new ResizeObserver(measure);
  measure();
  watcher.observe(section);
  resizer.observe(canvas);
  window.addEventListener("scroll", wake, { passive: true });

  return () => {
    destroyed = true;
    film?.close();
    cancelAnimationFrame(request);
    watcher.disconnect();
    resizer.disconnect();
    window.removeEventListener("scroll", wake);
  };
}

export default createDesk;
