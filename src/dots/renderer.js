// Dibuja los puntos con WebGL 2. La tarjeta gráfica mezcla la figura A con la B,
// así que mover 20.000 puntos cuesta lo mismo que mover uno desde JavaScript.

const VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aFrom;       // x, y, tamaño con tinta oscura, tamaño con tinta clara
layout(location = 1) in vec4 aTo;
layout(location = 2) in vec4 aFromColor;
layout(location = 3) in vec4 aToColor;
layout(location = 4) in vec2 aRandom;
layout(location = 5) in vec3 aFromRelief; // solo retrato: orientación x, y de la piel y profundidad
layout(location = 6) in vec3 aToRelief;

uniform vec4 uFromRect, uToRect;          // hueco en pantalla: x, y, ancho, alto
uniform vec2 uStep;                       // distancia entre puntos de A y de B
uniform vec2 uWave;                       // cuánto ondea cada figura
uniform vec2 uFace;                       // 1 si la figura es el retrato
uniform vec2 uAlpha;
uniform float uMix, uLight, uTime, uIntro, uDpr;
uniform vec2 uScreen;
uniform vec3 uClick;                      // x, y, segundos desde el clic
uniform vec3 uInk;
uniform vec2 uFocus;                      // punto hacia el que viaja la cámara
uniform float uBurst;                     // cuánto se separan en profundidad al atravesarlos
uniform float uScatter;                   // cuánto les falta para colocarse al llegar
uniform vec2 uTurn;                       // giro de la cabeza, en radianes
uniform vec3 uLamp;                       // dirección de la luz sobre la cara
uniform float uMaxSize;
uniform sampler2D uFlow;

out vec4 vColor;
out float vSize;

// Coloca un punto del retrato en 3D: gira la cabeza (los hombros, menos) y la ilumina
vec2 pose(vec4 dot2, vec3 relief, vec4 rect, inout float size) {
  vec2 center = vec2(0.49, 0.56);
  float follow = mix(1.0, 0.3, smoothstep(0.62, 0.82, dot2.y));
  vec2 turn = uTurn * follow;
  mat3 yaw = mat3(cos(turn.x), 0.0, -sin(turn.x), 0.0, 1.0, 0.0, sin(turn.x), 0.0, cos(turn.x));
  mat3 pitch = mat3(1.0, 0.0, 0.0, 0.0, cos(turn.y), -sin(turn.y), 0.0, sin(turn.y), cos(turn.y));
  mat3 rotation = pitch * yaw;

  vec3 place = rotation * vec3((dot2.xy - center) * rect.zw, (relief.z + 0.12) * rect.z);
  vec3 normal = rotation * vec3(relief.xy, sqrt(max(0.0, 1.0 - dot(relief.xy, relief.xy))));
  float lit = max(0.0, dot(normal, uLamp));
  size = min(1.12, size * mix(1.42 - 0.6 * lit, 0.3 + 0.95 * lit, uLight)) * smoothstep(0.0, 0.25, normal.z);
  return rect.xy + center * rect.zw + place.xy * (2.6 * rect.z) / (2.6 * rect.z - place.z);
}

float ease(float t) { return t * t * (3.0 - 2.0 * t); }

void main() {
  // Cada punto sale en un momento distinto: primero los de la izquierda
  float delay = aRandom.x * 0.55;
  float m = ease(clamp(uMix * 1.55 - delay, 0.0, 1.0));

  vec2 from = uFromRect.xy + aFrom.xy * uFromRect.zw;
  vec2 to = uToRect.xy + aTo.xy * uToRect.zw;


  float fromSize = mix(aFrom.z, aFrom.w, uLight);
  float toSize = mix(aTo.z, aTo.w, uLight);
  if (uFace.x > 0.5) from = pose(aFrom, aFromRelief, uFromRect, fromSize);
  if (uFace.y > 0.5) to = pose(aTo, aToRelief, uToRect, toSize);

  vec2 p = mix(from, to, m);
  float size = mix(fromSize * uStep.x * uFromRect.z, toSize * uStep.y * uToRect.z, m);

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

  // Viaje hacia dentro: unos puntos pasan más cerca de la cámara que otros
  p = uFocus + (p - uFocus) * (1.0 + uBurst * aRandom.y);
  float fly = aRandom.y * 6.283 + aRandom.x * 40.0;
  p += vec2(cos(fly), sin(fly)) * uScatter * (0.2 + aRandom.y) * uFromRect.z;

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

  vec4 fromColor = vec4(mix(uInk, aFromColor.rgb, aFromColor.a), uAlpha.x);
  vec4 toColor = vec4(mix(uInk, aToColor.rgb, aToColor.a), uAlpha.y);
  vColor = mix(fromColor, toColor, m);

  vSize = min(size * uDpr, uMaxSize);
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

// Fondo: un círculo del color de la sección siguiente que crece desde el punto elegido
const BACKGROUND_VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const BACKGROUND_FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 uColor;
uniform vec3 uCircle;                     // x, y, radio
uniform float uHeight, uDpr;
out vec4 color;

void main() {
  vec2 p = vec2(gl_FragCoord.x, uHeight * uDpr - gl_FragCoord.y) / uDpr;
  float alpha = clamp((uCircle.z - length(p - uCircle.xy)) * uDpr + 0.5, 0.0, 1.0);
  color = vec4(uColor * alpha, alpha);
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
  const flat = upload(new Float32Array(count * 3)); // figuras sin relieve
  const maxSize = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] - 2;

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
    addShape({ geometry, color, relief, step }) {
      return { geometry: upload(geometry), color: upload(color), relief: relief ? upload(relief) : flat, step };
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

    // Una vez por fotograma: los empujes del ratón pierden fuerza
    relax(delta) {
      const fade = Math.exp(-delta * 2.2);
      for (let i = 0; i < flow.length; i++) flow[i] *= fade;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FLOW_WIDTH, FLOW_HEIGHT, gl.RG, gl.FLOAT, flow);
    },

    fill(color, [x, y, radius]) {
      gl.useProgram(background.program);
      gl.uniform3f(background.uniform("uColor"), ...toUnit(color));
      gl.uniform3f(background.uniform("uCircle"), x, y, radius);
      gl.uniform1f(background.uniform("uHeight"), height);
      gl.uniform1f(background.uniform("uDpr"), dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    draw(frame) {
      gl.useProgram(program);

      const { from, to } = frame;
      bind(0, from.shape.geometry, 4, gl.FLOAT, false);
      bind(1, to.shape.geometry, 4, gl.FLOAT, false);
      bind(2, from.shape.color, 4, gl.UNSIGNED_BYTE, true);
      bind(3, to.shape.color, 4, gl.UNSIGNED_BYTE, true);

      bind(5, from.shape.relief, 3, gl.FLOAT, false);
      bind(6, to.shape.relief, 3, gl.FLOAT, false);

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
      gl.uniform2f(uniform("uTurn"), ...frame.turn);
      gl.uniform3f(uniform("uLamp"), ...frame.lamp);
      gl.uniform2f(uniform("uFocus"), ...frame.focus);
      gl.uniform1f(uniform("uBurst"), frame.burst);
      gl.uniform1f(uniform("uScatter"), frame.scatter);
      gl.uniform1f(uniform("uMaxSize"), maxSize);
      gl.uniform3f(uniform("uClick"), ...frame.click);
      gl.uniform3f(uniform("uInk"), ...toUnit(frame.ink));
      gl.drawArrays(gl.POINTS, 0, count);
    },

    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
