// Imágenes que se pintan en un canvas para enseñarlas en la placa
const FONT = `"Archivo Variable", sans-serif`;

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function paint(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  return canvas;
}

function fitText(context, text, width, weight) {
  context.font = `${weight} 100px ${FONT}`;
  context.font = `${weight} ${(100 * width) / context.measureText(text).width}px ${FONT}`;
}

function backdrop(context, width, height, x, y) {
  const light = context.createRadialGradient(x, y, 0, x, y, Math.max(width, height) * 0.62);
  light.addColorStop(0, "#6a625b");
  light.addColorStop(0.45, "#2f2c2a");
  light.addColorStop(1, "#0d0d0e");
  context.fillStyle = light;
  context.fillRect(0, 0, width, height);
}

// El retrato va encima, en rect: x, y, ancho y alto de 0 a 1
export function coverImage([first, last], isSmall) {
  const [width, height] = isSmall ? [1000, 1250] : [1920, 960];
  const tall = isSmall ? 0.78 : 1.0;
  const wide = (tall * height * (326 / 398)) / width;
  const rect = isSmall ? [0.5 - wide * 0.49, 0.24, wide, tall] : [0.5 - wide * 0.49, 0.07, wide, tall];

  const image = paint(width, height, (context) => {
    backdrop(context, width, height, width * 0.56, height * 0.42);
    context.fillStyle = "#fff8ee";
    context.textBaseline = "alphabetic";
    if (isSmall) {
      fitText(context, first, width * 0.86, 620);
      context.fillText(first, width * 0.07, height * 0.235);
      fitText(context, last, width * 0.86, 620);
      context.fillText(last, width * 0.07, height * 0.45);
    } else {
      context.letterSpacing = "-4px";
      context.font = `620 224px ${FONT}`;
      context.fillText(first, width * 0.035, height * 0.58);
      context.textAlign = "right";
      context.fillText(last, width * 0.965, height * 0.58);
    }
  });
  return { image, rect };
}

export function messageImage(text) {
  return paint(2048, 480, (context, width, height) => {
    const light = context.createLinearGradient(0, 0, width, height);
    light.addColorStop(0, "#fff6e9");
    light.addColorStop(1, "#f3dfc6");
    context.fillStyle = light;
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#14110e";
    context.letterSpacing = "-6px";
    context.font = `620 330px ${FONT}`;
    context.textAlign = "center";
    context.fillText(text, width / 2, height * 0.73);
  });
}

/* ===== CAPAS DE UNA WEB: una por servicio, de atrás hacia delante ===== */
const LAYERS = {
  // Texto de código, línea a línea
  frontend(context) {
    const lines = [
      "function Reservas({ mesas }) {",
      "  const [hora, setHora] = useState(null);",
      "",
      "  return (",
      "    <section className=\"reservas\">",
      "      <h2>Reserva tu mesa</h2>",
      "      {mesas.map((mesa) => (",
      "        <Mesa key={mesa.id} {...mesa} />",
      "      ))}",
      "    </section>",
      "  );",
      "}",
    ];
    context.font = "600 35px ui-monospace, Menlo, Consolas, monospace";
    lines.forEach((line, index) => context.fillText(line, 60, 95 + index * 47));
  },

  // Los bloques de una página ya montada
  negocio(context) {
    context.fillRect(50, 50, 924, 54);
    context.fillRect(50, 150, 430, 40);
    context.fillRect(50, 206, 350, 40);
    for (const y of [280, 306, 332]) context.fillRect(50, y, 400, 12);
    context.beginPath();
    context.roundRect(50, 370, 190, 56, 28);
    context.roundRect(540, 150, 434, 276, 14);
    for (const x of [50, 366, 682]) context.roundRect(x, 474, 292, 160, 14);
    context.fill();
  },

  // Calles y la marca del negocio
  seo(context) {
    context.lineWidth = 9;
    context.globalAlpha = 0.55;
    context.beginPath();
    for (const [a, b, c, d] of [[0, 180, 1024, 60], [0, 420, 1024, 300], [0, 640, 1024, 540], [180, 0, 320, 683], [470, 0, 610, 683], [800, 0, 900, 683], [0, 60, 420, 683]]) {
      context.moveTo(a, b);
      context.lineTo(c, d);
    }
    context.stroke();
    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-out";
    context.beginPath();
    context.arc(545, 270, 170, 0, 7);
    context.fill();
    context.globalCompositeOperation = "source-over";
    context.beginPath();
    context.moveTo(545, 470);
    context.bezierCurveTo(500, 370, 425, 330, 425, 240);
    context.arc(545, 240, 120, Math.PI, 0);
    context.bezierCurveTo(665, 330, 590, 370, 545, 470);
    context.arc(545, 240, 46, 0, Math.PI * 2, true);
    context.fill("evenodd");
  },

  // Rejilla, cajas y tiradores de un programa de diseño
  diseno(context) {
    context.lineWidth = 2;
    context.globalAlpha = 0.4;
    for (let x = 50; x <= 974; x += 77) context.strokeRect(x, 0, 0.1, 683);
    context.globalAlpha = 1;
    context.lineWidth = 6;
    context.strokeRect(50, 50, 924, 54);
    context.strokeRect(50, 150, 430, 276);
    context.strokeRect(540, 150, 434, 276);
    for (const x of [50, 366, 682]) context.strokeRect(x, 474, 292, 160);
    for (const [x, y] of [[540, 150], [974, 150], [540, 426], [974, 426]]) context.fillRect(x - 13, y - 13, 26, 26);
    context.beginPath();
    context.moveTo(540, 426);
    context.bezierCurveTo(640, 180, 860, 180, 974, 426);
    context.stroke();
  },
};

export const layerImages = (ids) => ids.map((id) => paint(1024, 683, (context) => {
  context.fillStyle = "#fff";
  context.strokeStyle = "#fff";
  LAYERS[id](context);
}));
