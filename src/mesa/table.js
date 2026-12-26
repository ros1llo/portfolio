import { FRAME_WIDTH, SHADOW_PAD, createRandom, loadImage, loadPack } from "./pieces";
import scenes from "./scenes";
import createFilm from "./film";

const clamp = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (value) => {
  const t = clamp(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// Momentos del scroll dentro de una mesa, de 0 a 1
const TIMES = { order: 0.03, orderLength: 0.4, camera: 0.36, frame: 0.5, text: 0.56, read: 0.72, readEnd: 0.97 };
// Los del inicio: sube la cámara, el vídeo se cambia por los objetos y la mesa se aparta para el texto
const FILM_TIMES = { screenOff: 0.012, end: 0.5, swap: 0.485, swapEnd: 0.52, fade: 0.52, fadeEnd: 0.57, camera: 0.56, cameraEnd: 0.78, photo: 0.74, photoEnd: 0.86, text: 0.72 };
const PUSH_RADIUS = 190;
const LAPTOP_TOP = 0.228; // en el vídeo vertical, dónde empieza el portátil
const LAPTOP_SCREEN = { x: 0.149, y: 0.292, w: 0.2, h: 0.187 }; // pantalla del portátil en el primer fotograma

// Dibuja una mesa: los objetos sueltos, cómo se ordenan y la web en la que se convierten
function createTable({ canvas, filmCanvas, section, frame, id, screen, onStage }) {
  const context = canvas.getContext("2d");
  const scene = scenes[id];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hover = window.matchMedia("(hover: hover)").matches;
  const pointer = { x: -9999, y: -9999 };
  let pieces = null;
  let pack = null;
  let web = null;
  let size = null;
  let visible = false;
  let request = 0;
  let last = "";
  let stage = "";
  let destroyed = false;
  let film = null;
  const wall = document.createElement("canvas");
  wall.width = 8;
  wall.height = 1;
  let filmShape = "";

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    // El hueco de la web se mide contra la vista fija, no contra la página
    const view = canvas.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    const narrow = width < 800;
    size = {
      width,
      height,
      ratio,
      narrow,
      frame: { x: box.left - view.left, y: box.top - view.top, w: box.width, h: box.height },
      big: Math.min(width * 0.84, height * 1.36),
      unit: Math.max(width * 1.01, height * 0.78) / FRAME_WIDTH,
    };
    if (scene.film) measureFilm();
    if (pack) placePieces();
    last = "";
    wake();
  }

  // El vídeo cubre la pantalla entera; hay uno apaisado y otro vertical para móviles
  function measureFilm() {
    const { width, height } = size;
    const shape = width / height < 0.8 ? "tall" : "wide";
    if (shape !== filmShape) {
      film?.close();
      filmShape = shape;
      film = createFilm({
        shape,
        still: reduced,
        onReady: () => { last = ""; wake(); },
        onError: () => { film = null; },
      });
    }
    filmCanvas.width = canvas.width;
    filmCanvas.height = canvas.height;
    const aspect = shape === "tall" ? 9 / 16 : 16 / 9;
    const w = Math.max(width, height * aspect);
    const h = w / aspect;
    const y = (height - h) * 0.2;
    // En vertical el vídeo empieza algo más abajo, lo justo para no pisar la presentación
    const introEnd = section.querySelector(".hero-intro").getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
    const drop = shape === "tall" ? Math.max(0, introEnd + 12 - y - LAPTOP_TOP * h) : 0;
    size.film = { x: (width - w) / 2, y, w, h, drop };
    // La presentación va escrita en la pantalla del portátil
    section.style.setProperty("--pantalla-x", `${size.film.x + LAPTOP_SCREEN.x * w}px`);
    section.style.setProperty("--pantalla-y", `${size.film.y + LAPTOP_SCREEN.y * h}px`);
    section.style.setProperty("--pantalla-w", `${LAPTOP_SCREEN.w * w}px`);
    section.style.setProperty("--pantalla-h", `${LAPTOP_SCREEN.h * h}px`);
  }

  function placePieces() {
    const random = createRandom(scene.seed);
    pieces = pack.pieces.map((piece) => ({
      ...piece,
      loose: scene.place?.(piece.id, random, size.narrow) ?? null,
      seen: scene.film?.[filmShape][piece.id] ?? null,
      delay: random() * 0.5,
      push: { x: 0, y: 0, turn: 0 },
      depth: random(),
    }));
  }

  function progress() {
    const box = section.getBoundingClientRect();
    const distance = box.height - size.height;
    return { inside: distance > 0 ? clamp(-box.top / distance) : 0, enter: clamp(1 - box.top / size.height) };
  }

  function drawImagePart(image, part, x, y, turn, width, height) {
    const { ratio } = size;
    const cos = Math.cos(turn) * ratio;
    const sin = Math.sin(turn) * ratio;
    context.setTransform(cos, sin, -sin, cos, x * ratio, y * ratio);
    context.drawImage(image, part[0], part[1], part[2], part[3], -width / 2, -height / 2, width, height);
  }

  // Los objetos sueltos se apartan del ratón y vuelven a su sitio
  function pushPiece(piece, x, y, weight) {
    const { push } = piece;
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const distance = Math.hypot(dx, dy) || 1;
    const force = Math.max(0, 1 - distance / PUSH_RADIUS) ** 2 * 46 * weight;
    const targetX = (dx / distance) * force;
    const targetY = (dy / distance) * force;
    push.x += (targetX - push.x) * 0.14;
    push.y += (targetY - push.y) * 0.14;
    push.turn += ((dx > 0 ? 1 : -1) * force * 0.004 - push.turn) * 0.14;
    return Math.abs(targetX - push.x) + Math.abs(targetY - push.y) > 0.08;
  }

  // Del desorden a su sitio en la web
  function placeLoose(p, enter, left, top, unit) {
    const webAlpha = web ? ease((p - TIMES.frame) / 0.1) : 0;
    const onTable = webAlpha < 1 ? pieces : pieces.filter((piece) => piece.loose.stays);
    return onTable.map((piece) => {
      const { loose, r } = piece;
      const t = ease((p - TIMES.order) / TIMES.orderLength * 1.5 - piece.delay);
      const rise = Math.sin(Math.PI * t);
      return {
        piece,
        x: mix(loose.x * size.width, left + (r[0] + r[2] / 2) * unit, t),
        y: mix(loose.y * size.height + (1 - enter) * (piece.depth - 0.3) * 260, top + (r[1] + r[3] / 2) * unit, t),
        turn: loose.turn * (1 - t),
        scale: mix(loose.size * size.unit, unit, t) * (1 + rise * 0.06),
        lift: loose.lift * (1.4 - t * 0.9 + rise * 1.1),
        alpha: 1,
        weight: 1 - t,
        front: loose.front ? 1 : 0,
      };
    });
  }

  // De donde los deja el vídeo a su sitio junto al texto. La foto no sale en el vídeo: cae después
  function placeFromFilm(p, left, top, unit) {
    const alpha = clamp((p - FILM_TIMES.swap) / (FILM_TIMES.swapEnd - FILM_TIMES.swap));
    if (alpha === 0) return [];
    const filmUnit = size.film.w / FRAME_WIDTH;
    const photo = ease((p - FILM_TIMES.photo) / (FILM_TIMES.photoEnd - FILM_TIMES.photo));
    return pieces.filter((piece) => piece.seen || photo > 0).map((piece) => {
      const { r, seen } = piece;
      const endX = left + (r[0] + r[2] / 2) * unit;
      const endY = top + (r[1] + r[3] / 2) * unit;
      const base = { piece, weight: 0.6, front: seen ? 0 : 1 };
      if (!seen) {
        const fall = 1 - photo;
        return { ...base, x: endX, y: endY, turn: 0.06 + fall * 0.5, scale: unit * (1 + fall * 0.9), lift: 0.4 + fall * 7, alpha: clamp(photo * 2.5) };
      }
      const t = ease((p - FILM_TIMES.camera) / (FILM_TIMES.cameraEnd - FILM_TIMES.camera));
      const seenScale = (seen[2] / r[2]) * filmUnit;
      return {
        ...base,
        x: mix(size.film.x + (seen[0] + seen[2] / 2) * filmUnit, endX, t),
        y: mix(size.film.y + seen[1] * filmUnit + (r[3] / 2) * seenScale, endY, t),
        turn: 0,
        scale: mix(seenScale, unit, t),
        lift: 0.5,
        alpha,
      };
    });
  }

  // El vídeo va en su propio lienzo, por debajo del nombre
  function drawFilm(p) {
    const filmContext = filmCanvas.getContext("2d");
    const { ratio, film: box } = size;
    const alpha = 1 - clamp((p - FILM_TIMES.fade) / (FILM_TIMES.fadeEnd - FILM_TIMES.fade));
    filmContext.setTransform(1, 0, 0, 1, 0, 0);
    filmContext.clearRect(0, 0, filmCanvas.width, filmCanvas.height);
    const frame = alpha > 0 && film ? film.get(p / FILM_TIMES.end) : null;
    if (!frame) return;
    const top = box.y + box.drop * (1 - ease(p / 0.3));
    filmContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    filmContext.globalAlpha = alpha;
    // El hueco de arriba se rellena con el color de la pared, estirado y sin detalle para que no haga rayas
    if (top > 0) {
      wall.getContext("2d").drawImage(frame.image, 0, 0, frame.image.width, 8, 0, 0, wall.width, 1);
      filmContext.drawImage(wall, box.x, 0, box.w, top + 1);
    }
    filmContext.drawImage(frame.image, box.x, top, box.w, box.h);
    if (frame.front) {
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.drawImage(frame.front, box.x, top, box.w, (frame.front.height / frame.front.width) * box.w);
    }
  }

  function draw(p, enter) {
    const camera = scene.film ? 1 : ease((p - TIMES.camera) / 0.2);
    const webAlpha = web ? ease((p - TIMES.frame) / 0.1) : 0;
    const box = size.frame;
    const width = mix(size.big, box.w, camera);
    const unit = width / FRAME_WIDTH;
    const centerX = mix(size.width / 2, box.x + box.w / 2, camera);
    const centerY = mix(size.height / 2, box.y + box.h / 2, camera);
    const left = centerX - width / 2;
    const top = centerY - (width * box.h) / box.w / 2;
    let moving = false;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (scene.film) drawFilm(p);

    const placed = !pieces ? [] : scene.film ? placeFromFilm(p, left, top, unit) : placeLoose(p, enter, left, top, unit);
    if (placed.length > 0) {
      for (const item of placed) {
        if (hover && !reduced) moving = pushPiece(item.piece, item.x, item.y, item.weight) || moving;
        item.x += item.piece.push.x;
        item.y += item.piece.push.y;
        item.turn += item.piece.push.turn;
      }
      // Lo que queda fuera de la pantalla no se dibuja
      const inView = placed.filter(({ piece, x, y, scale }) => {
        const reach = (Math.hypot(piece.r[2], piece.r[3]) / 2 + SHADOW_PAD * 3) * scale;
        return x > -reach && x < size.width + reach && y > -reach && y < size.height + reach;
      });
      inView.sort((a, b) => a.front - b.front);

      const drawShadow = (item) => {
        const { r, b } = item.piece;
        const w = (r[2] + SHADOW_PAD * 2) * item.scale;
        const h = (r[3] + SHADOW_PAD * 2) * item.scale;
        const offset = item.lift * size.unit;
        context.globalAlpha = 0.3 * item.alpha;
        drawImagePart(pack.shadow, b, item.x + 6 * offset, item.y + 18 * offset, item.turn, w, h);
        if (Math.min(r[2], r[3]) < 60) return; // a lo fino le basta una sombra
        context.globalAlpha = 0.2 * item.alpha;
        drawImagePart(pack.shadow, b, item.x + 20 * offset, item.y + 62 * offset, item.turn, w * 1.03, h * 1.03);
        context.globalAlpha = 1;
      };
      const drawPiece = (item) => {
        context.globalAlpha = item.alpha;
        drawImagePart(pack.image, item.piece.s, item.x, item.y, item.turn, item.piece.r[2] * item.scale + 0.8, item.piece.r[3] * item.scale + 0.8); // +0.8: sin rendijas entre piezas vecinas
        context.globalAlpha = 1;
      };

      for (const item of inView) if (!item.front) drawShadow(item);
      for (const item of inView) {
        if (item.front) drawShadow(item);
        drawPiece(item);
      }
    }

    if (webAlpha > 0) {
      const height = (width * box.h) / box.w;
      const { ratio } = size;
      const scale = web.naturalWidth / width;
      const read = ease((p - TIMES.read) / (TIMES.readEnd - TIMES.read)) * Math.max(0, web.naturalHeight - height * scale);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.globalAlpha = webAlpha;
      context.drawImage(web, 0, read, web.naturalWidth, height * scale, left, top, width, height);
      context.globalAlpha = 1;
    }
    return moving;
  }

  function tick() {
    request = 0;
    if (!visible || (!pieces && !scene.film) || destroyed) return;
    const { inside, enter } = progress();
    // Con "reducir movimiento" no hay viaje: la mesa está revuelta o ya ordenada
    const p = reduced ? (inside < 0.4 ? 0 : scene.film ? 0.9 : 0.7) : inside;
    const key = `${p.toFixed(5)}|${enter.toFixed(4)}|${pointer.x}|${pointer.y}`;
    let moving = false;
    if (key !== last) {
      moving = draw(p, reduced ? 1 : enter);
      last = moving ? "" : key;
    }
    // El nombre sale por arriba mientras sube la cámara
    if (scene.film) section.style.setProperty("--sube", Math.min(p, 0.2).toFixed(4));
    const [startOrder, showText] = scene.film ? [FILM_TIMES.screenOff, FILM_TIMES.text] : [0.06, TIMES.text];
    const nextStage = p < startOrder ? "loose" : p > showText ? "web" : "order";
    if (nextStage !== stage) {
      stage = nextStage;
      onStage(stage);
    }
    if (moving) wake();
  }

  function wake() {
    if (!request && visible) request = requestAnimationFrame(tick);
  }

  const handlePointer = (event) => {
    if (event.pointerType !== "mouse") return;
    const view = canvas.getBoundingClientRect();
    pointer.x = event.clientX - view.left;
    pointer.y = event.clientY - view.top;
    wake();
  };

  // Las fotos se piden un poco antes de llegar a la mesa
  const loader = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    loader.disconnect();
    try {
      pack = await loadPack(id);
      if (destroyed) return;
      placePieces();
      wake();
      if (screen) web = await loadImage(screen);
      last = "";
      wake();
    } catch {
      // Sin las fotos se queda la imagen normal de la web
      if (!destroyed) onStage("fallback");
    }
  }, { rootMargin: "150% 0px" });

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = "";
    wake();
  });

  const resizer = new ResizeObserver(measure);
  measure();
  loader.observe(section);
  watcher.observe(section);
  resizer.observe(canvas);
  if (scene.film) document.fonts.ready.then(() => { if (!destroyed) measure(); }); // la letra cambia dónde acaba la presentación
  window.addEventListener("scroll", wake, { passive: true });
  if (hover) window.addEventListener("pointermove", handlePointer, { passive: true });

  return () => {
    destroyed = true;
    film?.close();
    cancelAnimationFrame(request);
    loader.disconnect();
    watcher.disconnect();
    resizer.disconnect();
    window.removeEventListener("scroll", wake);
    window.removeEventListener("pointermove", handlePointer);
  };
}

export default createTable;
