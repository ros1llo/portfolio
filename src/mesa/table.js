import { FRAME_WIDTH, SHADOW_PAD, createRandom, loadImage, loadPack } from "./pieces";
import scenes from "./scenes";

const clamp = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (value) => {
  const t = clamp(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// Momentos del scroll dentro de una mesa, de 0 a 1
const TIMES = { order: 0.03, orderLength: 0.4, camera: 0.36, frame: 0.5, text: 0.56, read: 0.72, readEnd: 0.97 };
const PUSH_RADIUS = 190;
const DROP = { length: 620, spread: 520 }; // al abrir la página, los objetos caen sobre la mesa

// Dibuja una mesa: los objetos sueltos, cómo se ordenan y la web en la que se convierten
function createTable({ canvas, section, frame, id, screen, onStage }) {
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
  let dropStart = 0;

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
    if (pack) placePieces();
    last = "";
    wake();
  }

  function placePieces() {
    const random = createRandom(scene.seed);
    pieces = pack.pieces.map((piece) => ({
      ...piece,
      loose: scene.place(piece.id, random, size.narrow),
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

  function draw(p, enter) {
    const dropTime = dropStart ? performance.now() - dropStart : Infinity;
    const camera = ease((p - TIMES.camera) / 0.2);
    const webAlpha = web ? ease((p - TIMES.frame) / 0.1) : 0;
    const box = size.frame;
    const width = mix(size.big, box.w, camera);
    const unit = width / FRAME_WIDTH;
    const centerX = mix(size.width / 2, box.x + box.w / 2, camera);
    const centerY = mix(size.height / 2, box.y + box.h / 2, camera);
    const left = centerX - width / 2;
    const top = centerY - (width * box.h) / box.w / 2;
    let moving = dropTime < DROP.length + DROP.spread;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);

    const onTable = webAlpha < 1 ? pieces : pieces.filter((piece) => piece.loose.stays);
    if (onTable.length > 0) {
      const placed = onTable.map((piece) => {
        const { loose, r } = piece;
        const t = ease((p - TIMES.order) / TIMES.orderLength * 1.5 - piece.delay);
        const rise = Math.sin(Math.PI * t);
        const fall = dropTime === Infinity ? 0 : (1 - clamp((dropTime - piece.depth * DROP.spread) / DROP.length)) ** 3;
        const x = mix(loose.x * size.width, left + (r[0] + r[2] / 2) * unit, t);
        const y = mix(loose.y * size.height + (1 - enter) * (piece.depth - 0.3) * 260, top + (r[1] + r[3] / 2) * unit, t);
        if (hover && !reduced) moving = pushPiece(piece, x, y, 1 - t) || moving;
        return {
          piece,
          x: x + piece.push.x,
          y: y + piece.push.y,
          turn: loose.turn * (1 - t) + piece.push.turn,
          scale: mix(loose.size * size.unit, unit, t) * (1 + rise * 0.06 + fall * 0.9),
          lift: loose.lift * (1.4 - t * 0.9 + rise * 1.1 + fall * 7),
          alpha: clamp((1 - fall) * 2.2),
          front: loose.front ? 1 : 0,
        };
      });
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
    if (!visible || !pieces || destroyed) return;
    const { inside, enter } = progress();
    // Con "reducir movimiento" no hay viaje: la mesa está revuelta o ya ordenada
    const p = reduced ? (inside < 0.4 ? 0 : 0.7) : inside;
    const key = `${p.toFixed(5)}|${enter.toFixed(4)}|${pointer.x}|${pointer.y}`;
    let moving = false;
    if (key !== last) {
      moving = draw(p, reduced ? 1 : enter);
      last = moving ? "" : key;
    }
    const nextStage = p < 0.06 ? "loose" : p > TIMES.text ? "web" : "order";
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
      if (!reduced && !screen && progress().inside < 0.02) dropStart = performance.now();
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
  window.addEventListener("scroll", wake, { passive: true });
  if (hover) window.addEventListener("pointermove", handlePointer, { passive: true });

  return () => {
    destroyed = true;
    cancelAnimationFrame(request);
    loader.disconnect();
    watcher.disconnect();
    resizer.disconnect();
    window.removeEventListener("scroll", wake);
    window.removeEventListener("pointermove", handlePointer);
  };
}

export default createTable;
