// Cada mesa tiene un pack en public/mesa/: id.webp (los objetos), id-sombra.webp
// (sus sombras ya desenfocadas) e id.json (dónde está cada uno y dónde acaba).
const FRAME_WIDTH = 2400; // las posiciones finales van en una web de 2400 x 1600
const SHADOW_PAD = 60;

const packs = new Map();

function loadImage(src) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

async function readPack(id) {
  const [image, shadow, pieces] = await Promise.all([
    loadImage(`/mesa/${id}.webp`),
    loadImage(`/mesa/${id}-sombra.webp`),
    fetch(`/mesa/${id}.json`).then((response) => response.json()),
  ]);
  return { image, shadow, pieces };
}

function loadPack(id) {
  if (!packs.has(id)) packs.set(id, readPack(id));
  return packs.get(id);
}

// Azar con semilla: el desorden es siempre el mismo
function createRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

export { FRAME_WIDTH, SHADOW_PAD, createRandom, loadImage, loadPack };
