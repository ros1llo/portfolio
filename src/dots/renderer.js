// Dibuja los puntos con WebGL 2. La tarjeta gráfica mezcla la figura A con la B,
// así que mover 20.000 puntos cuesta lo mismo que mover uno desde JavaScript.

const VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aFrom;       // x, y, tamaño con tinta oscura, tamaño con tinta clara
layout(location = 1) in vec4 aTo;
layout(location = 2) in vec4 aFromColor;
layout(location = 3) in vec4 aToColor;
layout(location = 4) in vec2 aRandom;

uniform vec4 uFromRect, uToRect;          // hueco en pantalla: x, y, ancho, alto
uniform vec2 uStep;                       // distancia entre puntos de A y de B
uniform vec2 uWave;                       // cuánto ondea cada figura
uniform vec2 uFace;                       // 1 si la figura es el retrato
uniform vec2 uAlpha;
uniform float uMix, uLight, uTime, uIntro, uDpr;
uniform vec2 uScreen, uLook;
uniform vec3 uClick;                      // x, y, segundos desde el clic
uniform vec3 uInk, uNextInk;             // tinta por encima y por debajo de uEdge
uniform float uEdge;
uniform sampler2D uFlow;

out vec4 vColor;
out float vSize;

float ease(float t) { return t * t * (3.0 - 2.0 * t); }

void main() {
  // Cada punto sale en un momento distinto: primero los de la izquierda
  float delay = aRandom.x * 0.55;
  float m = ease(clamp(uMix * 1.55 - delay, 0.0, 1.0));

  vec2 from = uFromRect.xy + aFrom.xy * uFromRect.zw;
  vec2 to = uToRect.xy + aTo.xy * uToRect.zw;

  // El retrato gira un poco hacia el ratón: el centro de la cara se mueve más que el borde
  vec2 fromFace = (aFrom.xy - vec2(0.5, 0.45)) * vec2(2.2, 2.0);
  vec2 toFace = (aTo.xy - vec2(0.5, 0.45)) * vec2(2.2, 2.0);
  from += uLook * uFace.x * exp(-dot(fromFace, fromFace)) * uFromRect.z * 0.035;
  to += uLook * uFace.y * exp(-dot(toFace, toFace)) * uToRect.z * 0.035;

  vec2 p = mix(from, to, m);
  float size = mix(
    mix(aFrom.z, aFrom.w, uLight) * uStep.x * uFromRect.z,
    mix(aTo.z, aTo.w, uLight) * uStep.y * uToRect.z,
    m
  );

  // A mitad de viaje se dispersan en remolino
  float trip = sin(m * 3.14159);
  float angle = aRandom.y * 6.283 + p.y * 0.004 + p.x * 0.002;
  p += vec2(cos(angle), sin(angle)) * trip * min(uScreen.x, uScreen.y) * (0.03 + 0.2 * aRandom.x * aRandom.x);
  size = mix(size, max(size, 2.0), trip * 0.6);

  // Oleaje de la pantalla RGB
  float wave = mix(uWave.x, uWave.y, m);
  float height = sin(p.x * 0.006 + uTime * 0.9) + sin(p.y * 0.009 - uTime * 0.7) + sin((p.x + p.y) * 0.004 + uTime * 0.5);
  p.y += wave * height * 9.0;
  size *= 1.0 + wave * height * 0.42;

  // Entrada: todos empiezan en una cuadrícula igual, como una pantalla sin nada
  float i = ease(clamp(uIntro * 1.6 - aRandom.x * 0.6, 0.0, 1.0));
  vec2 grid = vec2(aFrom.x, fract(aRandom.y * 7.0 + aRandom.x)) * uScreen;
  p = mix(floor(grid / 14.0) * 14.0 + 7.0, p, i);
  size = mix(2.4, size, i);

  // El ratón empuja y el clic lanza una onda
  // Cada punto cede distinto, así la cara se deshace en vez de estirarse como goma
  vec2 flow = texture(uFlow, p / uScreen).xy;
  p += flow * (0.3 + 1.9 * aRandom.x * aRandom.x) + vec2(-flow.y, flow.x) * (aRandom.y - 0.5) * 1.1;
  vec2 away = p - uClick.xy;
  float distance = length(away) + 0.001;
  float ring = exp(-pow((distance - uClick.z * 900.0) / 80.0, 2.0)) * exp(-uClick.z * 1.8);
  p += away / distance * ring * 70.0;

  p += 0.5 * vec2(sin(uTime + aRandom.x * 40.0), cos(uTime * 1.2 + aRandom.y * 40.0));

  vec3 ink = p.y < uEdge ? uInk : uNextInk;
  vec4 fromColor = vec4(mix(ink, aFromColor.rgb, aFromColor.a), uAlpha.x);
  vec4 toColor = vec4(mix(ink, aToColor.rgb, aToColor.a), uAlpha.y);
  vColor = mix(fromColor, toColor, m);

  vSize = size * uDpr;
  gl_PointSize = vSize + 1.5;
  gl_Position = vSize < 0.4
    ? vec4(2.0, 2.0, 0.0, 1.0)
    : vec4(p.x / uScreen.x * 2.0 - 1.0, 1.0 - p.y / uScreen.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vColor;
in float vSize;
out vec4 color;

void main() {
  float distance = length(gl_PointCoord - 0.5) * (vSize + 1.5);
  float alpha = vColor.a * clamp(vSize * 0.5 - distance + 0.5, 0.0, 1.0);
  color = vec4(vColor.rgb * alpha, alpha);
}`;

// Fondo: el color de una sección se convierte en el de la siguiente con una trama de puntos
const BACKGROUND_VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const BACKGROUND_FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 uTop, uBottom;
uniform float uEdge, uHeight, uDpr;
out vec4 color;

const float CELL = 22.0;

float dotAt(vec2 p, vec2 offset) {
  vec2 center = (floor(p / CELL - offset) + 0.5 + offset) * CELL;
  float grow = smoothstep(-150.0, 90.0, center.y - uEdge);
  float radius = grow * CELL * 0.75;
  return clamp((radius - length(p - center)) * uDpr + 0.5, 0.0, 1.0) * step(0.001, grow);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uHeight * uDpr - gl_FragCoord.y) / uDpr;
  float cover = max(dotAt(p, vec2(0.0)), dotAt(p, vec2(0.5)));
  color = vec4(mix(uTop, uBottom, cover), 1.0);
}`;

const FLOW_WIDTH = 48;
const FLOW_HEIGHT = 30;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

function link(gl, vertex, fragment) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);

  const locations = {};
  return { program, uniform: (name) => (locations[name] ??= gl.getUniformLocation(program, name)) };
}

export function createRenderer(canvas, count) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return null;

  const { program, uniform } = link(gl, VERTEX, FRAGMENT);
  const background = link(gl, BACKGROUND_VERTEX, BACKGROUND_FRAGMENT);
  const toUnit = (color) => color.map((channel) => channel / 255);

  const upload = (data) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  };

  const bind = (location, buffer, size, type, normalized) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, type, normalized, 0, 0);
  };

  const random = new Float32Array(count * 2).map(Math.random);
  // La primera cifra decide el orden de salida: mezcla posición (izquierda a derecha) y azar
  for (let i = 0; i < count; i++) random[i * 2] = 0.65 * (i / count) + 0.35 * random[i * 2];
  bind(4, upload(random), 2, gl.FLOAT, false);

  // Rejilla de empujes del ratón. Se desvanece sola, por eso los puntos vuelven a su sitio
  const flow = new Float32Array(FLOW_WIDTH * FLOW_HEIGHT * 2);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, FLOW_WIDTH, FLOW_HEIGHT, 0, gl.RG, gl.FLOAT, flow);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let width = 1;
  let height = 1;
  let dpr = 1;

  return {
    addShape({ geometry, color, step }) {
      return { geometry: upload(geometry), color: upload(color), step };
    },

    resize() {
      width = window.innerWidth;
      height = canvas.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    push(x, y, velocityX, velocityY) {
      const radius = Math.max(70, Math.min(width, height) * 0.13);
      for (let row = 0; row < FLOW_HEIGHT; row++) {
        for (let column = 0; column < FLOW_WIDTH; column++) {
          const dx = ((column + 0.5) / FLOW_WIDTH) * width - x;
          const dy = ((row + 0.5) / FLOW_HEIGHT) * height - y;
          const force = Math.exp(-(dx * dx + dy * dy) / (radius * radius));
          if (force < 0.01) continue;
          const index = (row * FLOW_WIDTH + column) * 2;
          flow[index] = Math.max(-130, Math.min(130, flow[index] + velocityX * force * 0.55 + dx * force * 0.05));
          flow[index + 1] = Math.max(-130, Math.min(130, flow[index + 1] + velocityY * force * 0.55 + dy * force * 0.05));
        }
      }
    },

    drawBackground({ top, bottom, edge }) {
      gl.useProgram(background.program);
      gl.uniform3f(background.uniform("uTop"), ...toUnit(top));
      gl.uniform3f(background.uniform("uBottom"), ...toUnit(bottom));
      gl.uniform1f(background.uniform("uEdge"), edge);
      gl.uniform1f(background.uniform("uHeight"), height);
      gl.uniform1f(background.uniform("uDpr"), dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    draw(frame, delta) {
      const fade = Math.exp(-delta * 2.2);
      for (let i = 0; i < flow.length; i++) flow[i] *= fade;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FLOW_WIDTH, FLOW_HEIGHT, gl.RG, gl.FLOAT, flow);

      gl.useProgram(program);

      const { from, to } = frame;
      bind(0, from.shape.geometry, 4, gl.FLOAT, false);
      bind(1, to.shape.geometry, 4, gl.FLOAT, false);
      bind(2, from.shape.color, 4, gl.UNSIGNED_BYTE, true);
      bind(3, to.shape.color, 4, gl.UNSIGNED_BYTE, true);

      gl.uniform4f(uniform("uFromRect"), ...from.rect);
      gl.uniform4f(uniform("uToRect"), ...to.rect);
      gl.uniform2f(uniform("uStep"), from.shape.step, to.shape.step);
      gl.uniform2f(uniform("uWave"), from.wave, to.wave);
      gl.uniform2f(uniform("uFace"), from.face, to.face);
      gl.uniform2f(uniform("uAlpha"), from.alpha, to.alpha);
      gl.uniform1f(uniform("uMix"), frame.mix);
      gl.uniform1f(uniform("uLight"), frame.light);
      gl.uniform1f(uniform("uTime"), frame.time);
      gl.uniform1f(uniform("uIntro"), frame.intro);
      gl.uniform1f(uniform("uDpr"), dpr);
      gl.uniform2f(uniform("uScreen"), width, height);
      gl.uniform2f(uniform("uLook"), ...frame.look);
      gl.uniform3f(uniform("uClick"), ...frame.click);
      gl.uniform3f(uniform("uInk"), ...toUnit(frame.ink));
      gl.uniform3f(uniform("uNextInk"), ...toUnit(frame.nextInk));
      gl.uniform1f(uniform("uEdge"), frame.edge);
      gl.drawArrays(gl.POINTS, 0, count);
    },

    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
