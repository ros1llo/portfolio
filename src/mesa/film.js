// El vídeo del escritorio, guardado fotograma a fotograma para moverlo con el scroll.
// En public/mesa/escritorio/: ancho/ (16:9) y alto/ (9:16). Los "delante" son el portátil
// y los cascos recortados, para que el nombre pase por detrás de ellos.
const KEPT = 14; // fotogramas abiertos a la vez: cada uno ocupa unos 8 MB de memoria
const LANES = 6;

// En el móvil va uno de cada dos fotogramas: la mitad de datos
const shapes = {
  wide: { folder: "ancho", frames: 121, frontFrames: 32 },
  tall: { folder: "alto", frames: 61, frontFrames: 16 },
};

const pad = (number) => String(number).padStart(3, "0");

// Primero unos pocos repartidos por todo el vídeo y después los de en medio
function loadOrder(frames) {
  const order = new Set([0, frames - 1]);
  for (const step of [16, 8, 4, 2, 1]) {
    for (let frame = 0; frame < frames; frame += step) order.add(frame);
  }
  return [...order];
}

function createFilm({ shape, still, onReady, onError }) {
  const { folder, frames, frontFrames } = shapes[shape];
  const clampFrame = (number) => Math.min(frames - 1, Math.max(0, number));
  const files = new Map(); // descargados: { image, front }
  const open = new Map(); // descomprimidos y listos para dibujar
  const opening = new Set();
  let wanted = 0;
  let closed = false;

  async function openFrame(frame) {
    if (open.has(frame) || opening.has(frame) || !files.has(frame)) return;
    opening.add(frame);
    const { image, front } = files.get(frame);
    const [imageBitmap, frontBitmap] = await Promise.all([createImageBitmap(image), front && createImageBitmap(front)]);
    opening.delete(frame);
    if (closed) return;
    open.set(frame, { image: imageBitmap, front: frontBitmap });
    trim();
    onReady();
  }

  function closeFrame(frame) {
    open.get(frame).image.close();
    open.get(frame).front?.close();
    open.delete(frame);
  }

  // Se sueltan los que quedan más lejos de donde está el scroll
  function trim() {
    if (open.size <= KEPT) return;
    const farthest = [...open.keys()].sort((a, b) => Math.abs(b - wanted) - Math.abs(a - wanted));
    farthest.slice(0, open.size - KEPT).forEach(closeFrame);
  }

  async function read(file) {
    const response = await fetch(`/mesa/escritorio/${folder}/${file}.webp`);
    if (!response.ok) throw new Error(`No se ha podido cargar ${file}`);
    return response.blob();
  }

  async function download(frame) {
    const [image, front] = await Promise.all([read(pad(frame)), frame < frontFrames ? read(`delante-${pad(frame)}`) : null]);
    files.set(frame, { image, front });
  }

  async function start() {
    try {
      await download(0);
      await openFrame(0);
    } catch {
      if (!closed) onError();
      return;
    }
    if (still) return;
    const queue = loadOrder(frames).slice(1);
    const lane = async () => {
      while (queue.length > 0 && !closed) {
        const frame = queue.shift();
        // Si uno falla no pasa nada: se enseña el de al lado
        await download(frame).catch(() => {});
        if (Math.abs(frame - wanted) < 9) openFrame(frame);
      }
    };
    for (let i = 0; i < LANES; i++) lane();
  }

  // progress va de 0 a 1. Da el fotograma pedido o, si aún no ha llegado, el más cercano
  function get(progress) {
    const target = clampFrame(Math.round(progress * (frames - 1)));
    const forward = target >= wanted ? 1 : -1;
    wanted = target;
    openFrame(target);
    for (let step = 1; step < 6; step++) openFrame(clampFrame(target + step * forward));
    openFrame(clampFrame(target - forward));
    let best = null;
    for (const frame of open.keys()) {
      if (best === null || Math.abs(frame - target) < Math.abs(best - target)) best = frame;
    }
    return best === null ? null : open.get(best);
  }

  function close() {
    closed = true;
    [...open.keys()].forEach(closeFrame);
  }

  start();
  return { get, close };
}

export default createFilm;
