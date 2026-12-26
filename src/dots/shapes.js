// Cada figura es una lista de puntos. Por punto guardamos:
//   x, y      posición dentro de su hueco (0 a 1)
//   dark      tamaño cuando la tinta es más oscura que el fondo (0 a 1)
//   light     tamaño cuando la tinta es más clara que el fondo (0 a 1)
//   color     rgba; con a = 0 el punto usa la tinta de la sección
//   relief    solo en el retrato: hacia dónde mira la piel (nx, ny) y su profundidad
// step es la distancia entre puntos, medida en anchos del hueco.

const random = (seed) => {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

function readPixels(draw, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  draw(context, width, height);
  return context.getImageData(0, 0, width, height).data;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

// Recorre los píxeles en una trama a 45°, como la de imprenta
function eachCell(width, height, step, visit) {
  let row = 0;
  for (let y = step / 2; y < height; y += step / 2, row++) {
    for (let x = row % 2 ? step : step / 2; x < width; x += step) visit(x, y);
  }
}

// Busca la trama más fina que no pase del número de puntos disponible
function fitStep(width, height, limit, isInside) {
  let step = Math.sqrt((2 * width * height) / limit) * 0.55;
  for (;;) {
    let count = 0;
    eachCell(width, height, step, (x, y) => { if (isInside(x, y)) count++; });
    if (count <= limit) return step;
    step *= 1.04;
  }
}

// Todas las figuras acaban con el mismo número de puntos: los que sobran miden 0.
// Se ordenan de izquierda a derecha para que al transformarse viajen en oleada.
function pack(points, limit, step) {
  const sorted = points
    .map((point, index) => ({ point, key: point.x + random(index) * 0.35 }))
    .sort((a, b) => a.key - b.key)
    .map(({ point }) => point);

  const geometry = new Float32Array(limit * 4);
  const color = new Uint8Array(limit * 4);
  const relief = sorted[0].relief ? new Float32Array(limit * 3) : null;

  for (let i = 0; i < limit; i++) {
    const index = Math.floor((i * sorted.length) / limit);
    const repeated = i > 0 && index === Math.floor(((i - 1) * sorted.length) / limit);
    const { x, y, dark, light, rgba, relief: skin } = sorted[index];
    geometry.set([x, y, repeated ? 0 : dark, repeated ? 0 : light], i * 4);
    if (rgba) color.set(rgba, i * 4);
    if (skin) relief.set(skin, i * 3);
  }

  return { geometry, color, relief, step };
}

// relieve.webp guarda el volumen de la cara: rojo y verde son la orientación de la piel
// y azul la profundidad, de -0.36 a 0.14 anchos de foto
export async function portraitShape(src, reliefSrc, limit) {
  const [image, reliefImage] = await Promise.all([loadImage(src), loadImage(reliefSrc)]);
  const { width, height } = image;
  const data = readPixels((context) => context.drawImage(image, 0, 0), width, height);
  const skin = readPixels((context) => context.drawImage(reliefImage, 0, 0, width, height), width, height);
  const at = (x, y) => (Math.floor(y) * width + Math.floor(x)) * 4;
  const step = fitStep(width, height, limit, (x, y) => data[at(x, y) + 3] > 90);
  const points = [];

  eachCell(width, height, step, (x, y) => {
    const index = at(x, y);
    if (data[index + 3] <= 90) return;
    const luminance = Math.min(1, Math.max(0, (data[index] / 255 - 0.08) / 0.8));
    // En modo oscuro la camiseta blanca taparía el nombre: se apaga hacia abajo
    const fade = Math.min(1, Math.max(0, (0.88 - y / height) / 0.14));
    // La foto corta los hombros en recto: se difuminan hacia los lados
    const sides = Math.min(1, Math.min(x, width - x) / width / 0.12);
    points.push({
      x: x / width,
      y: y / height,
      dark: (0.08 + 0.92 * (1 - luminance) ** 0.85) * Math.min(1, (1 - y / height) / 0.09) * sides,
      light: (0.1 + 0.9 * luminance ** 1.1) * fade * sides,
      relief: [skin[index] / 127.5 - 1, skin[index + 1] / 127.5 - 1, (skin[index + 2] / 255) * 0.5 - 0.36],
    });
  });

  return pack(points, limit, step / width);
}

export async function imageShape(src, limit) {
  const image = await loadImage(src);
  const width = 480;
  const height = Math.round((width * image.height) / image.width);
  const data = readPixels((context) => context.drawImage(image, 0, 0, width, height), width, height);
  const step = fitStep(width, height, limit, () => true);
  const points = [];

  eachCell(width, height, step, (x, y) => {
    const index = (Math.floor(y) * width + Math.floor(x)) * 4;
    points.push({
      x: x / width,
      y: y / height,
      dark: 1.05,
      light: 1.05,
      rgba: [data[index], data[index + 1], data[index + 2], 255],
    });
  });

  return pack(points, limit, step / width);
}

// Un dibujo en canvas (texto o icono): hay punto donde hay tinta
export function drawnShape(draw, limit, width = 600, height = 600) {
  const data = readPixels(draw, width, height);
  const isInside = (x, y) => data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] > 120;
  // Trama gruesa a propósito: tiene que verse que está hecho de puntos
  const step = Math.max(fitStep(width, height, limit, isInside), 13);
  const points = [];

  eachCell(width, height, step, (x, y) => {
    if (isInside(x, y)) points.push({ x: x / width, y: y / height, dark: 0.66, light: 0.66 });
  });

  return pack(points, limit, step / width);
}

// La pantalla vista con lupa: columnas de puntos rojos, verdes y azules
const RGB = [[255, 74, 74, 255], [60, 240, 120, 255], [80, 130, 255, 255]];

export function screenShape(limit, ratio) {
  const columns = Math.round(Math.sqrt(limit * ratio));
  const rows = Math.floor(limit / columns);
  const points = [];

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      points.push({
        x: (column + 0.5) / columns,
        y: (row + 0.5) / rows,
        dark: 0.34,
        light: 0.34,
        rgba: RGB[column % 3],
      });
    }
  }

  return pack(points, limit, 1 / columns);
}

export function textShape(text, limit, width = 1500, height = 290) {
  return drawnShape((context) => {
    context.font = `900 200px "Archivo Variable", sans-serif`;
    const metrics = context.measureText(text);
    const tall = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    const scale = Math.min((width * 0.98) / metrics.width, (height * 0.96) / tall);
    context.scale(scale, scale);
    context.fillText(text, 2, metrics.actualBoundingBoxAscent + 2);
  }, limit, width, height);
}

/* ===== ICONOS DE "QUÉ HAGO" (lienzo de 600 × 600) ===== */
export const ICONS = {
  frontend(context) {
    context.font = `800 430px "Archivo Variable", sans-serif`;
    context.textAlign = "center";
    context.fillText("{ }", 300, 435);
  },

  negocio(context) {
    context.lineWidth = 34;
    context.lineJoin = "round";
    context.strokeRect(50, 100, 500, 400);
    context.fillRect(50, 100, 500, 90);
    context.fillRect(110, 250, 190, 180);
    context.fillRect(350, 250, 140, 34);
    context.fillRect(350, 318, 140, 34);
    context.fillRect(350, 386, 90, 44);
  },

  seo(context) {
    context.beginPath();
    context.moveTo(300, 560);
    context.bezierCurveTo(230, 420, 120, 350, 120, 215);
    context.arc(300, 215, 180, Math.PI, 0);
    context.bezierCurveTo(480, 350, 370, 420, 300, 560);
    context.arc(300, 215, 75, 0, Math.PI * 2, true);
    context.fill("evenodd");
  },

  diseno(context) {
    context.lineWidth = 34;
    context.beginPath();
    context.moveTo(75, 480);
    context.bezierCurveTo(100, 130, 500, 130, 525, 480);
    context.stroke();
    context.lineWidth = 14;
    context.strokeRect(258, 175, 84, 84);
    context.fillRect(33, 438, 84, 84);
    context.fillRect(483, 438, 84, 84);
    context.fillRect(100, 210, 158, 14);
    context.fillRect(342, 210, 158, 14);
    context.beginPath();
    context.arc(86, 217, 34, 0, Math.PI * 2);
    context.arc(514, 217, 34, 0, Math.PI * 2);
    context.fill();
  },
};
