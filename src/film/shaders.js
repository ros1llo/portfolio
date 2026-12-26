// Todo el plano se calcula rayo a rayo: una placa de cristal, una mesa negra y dos focos de estudio.
// Unidades: la placa está en el origen y mide uSize * 2.

export const SCREEN_VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

export const FILM_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform vec2 uResolution;
uniform vec2 uCenter;          // dónde cae el objetivo de la cámara, en píxeles
uniform float uFocal, uDistance, uElevation, uYaw, uTime, uHouse;
uniform vec3 uTarget;          // punto de la placa al que se mira
uniform vec2 uSize;            // medio ancho y medio alto de la placa
uniform vec2 uLamp;            // el ratón mueve los focos
uniform float uExplode;        // 0 = una placa, 1 = cuatro capas separadas
uniform vec4 uActive;          // brillo de cada capa
uniform float uPower;          // brillo de la imagen
uniform float uWindow, uScroll; // parte visible de la captura y cuánto se ha bajado
uniform bool uQuick;           // equipo lento y en movimiento: sin suavizar los cantos
uniform float uMacro;          // 1 = se ven los píxeles
uniform sampler2D uContent;
uniform sampler2DArray uLayers;
out vec4 color;

const float DEPTH = 0.05;
const float CORNER = 0.07;
const float BEVEL = 0.024;
const float COLUMNS = 420.0;

mat3 toSlab;
bool onEdge = false;           // el rayo toca un canto: ahí hacen falta más muestras

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

float roundRect(vec2 p, vec2 size, float radius) {
  vec2 q = abs(p) - size + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

float slab(vec3 p) {
  vec2 q = vec2(roundRect(p.xy, uSize, CORNER), abs(p.z) - DEPTH) + BEVEL;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - BEVEL;
}

vec3 slabNormal(vec3 p) {
  vec2 e = vec2(0.0015, -0.0015);
  return normalize(e.xyy * slab(p + e.xyy) + e.yyx * slab(p + e.yyx) + e.yxy * slab(p + e.yxy) + e.xxx * slab(p + e.xxx));
}

// Focos de estudio: una caja de luz grande arriba y dos tiras a los lados
vec3 studio(vec3 d) {
  vec3 light = mix(vec3(0.012, 0.013, 0.016), vec3(0.62), uHouse);
  vec2 top = d.xz / max(d.y, 0.001);
  float box = d.y > 0.0 ? smoothstep(0.35, -0.1, roundRect(top - vec2(uLamp.x * 1.4, 0.7 + uLamp.y * 0.5), vec2(1.3, 0.5), 0.1)) : 0.0;
  vec2 side = vec2(d.y, d.z) / max(abs(d.x), 0.001);
  float strip = smoothstep(0.12, -0.06, roundRect(side - vec2(0.15, 0.3 + uLamp.x * 0.35 * sign(d.x)), vec2(1.5, 0.13), 0.05));
  vec3 warm = vec3(1.0, 0.86, 0.7);
  vec3 cool = vec3(0.68, 0.82, 1.0);
  // Ventana en diagonal: el reflejo que cruza el cristal cuando la placa está casi de frente
  float slant = d.z / max(abs(d.x), 0.001) + d.y * 1.6 + uLamp.x * 0.5 * sign(d.x);
  float window = d.z > 0.0 ? smoothstep(1.25, 1.32, slant) * smoothstep(2.35, 1.7, slant) : 0.0;
  return light + box * warm * 3.0 + strip * (d.x > 0.0 ? cool : warm) * 3.0 + window * vec3(0.95, 0.97, 1.0) * 1.5;
}

vec2 contentUv(vec2 p, vec2 inner) {
  vec2 uv = p / inner * vec2(0.5, -0.5) + 0.5;
  return vec2(uv.x, uv.y * uWindow + uScroll * (1.0 - uWindow));
}

vec3 image(vec2 uv, float lod) { return textureLod(uContent, uv, lod).rgb; }

// De cerca la imagen son píxeles, y cada píxel tres barras: roja, verde y azul
vec3 pixels(vec2 uv, vec2 inner, float blur) {
  vec2 cells = vec2(COLUMNS, COLUMNS * inner.y / inner.x);
  vec2 p = uv * cells;
  vec3 sum = vec3(0.0);
  float radius = 0.13 + blur;
  float gain = 1.0 / (1.0 + blur * blur * 26.0);
  int near = uQuick ? 0 : 1;
  for (int y = -near; y <= near; y++) for (int x = -near; x <= near; x++) {
    vec2 cell = floor(p) + vec2(x, y);
    vec3 value = image((cell + 0.5) / cells, 0.0);
    for (int c = 0; c < 3; c++) {
      vec2 away = p - cell - vec2((float(c) + 0.5) / 3.0, 0.5);
      away.y = max(abs(away.y) - 0.3, 0.0);
      float shape = smoothstep(radius, radius * 0.72, length(away));
      sum[c] += value[c] * shape * gain;
    }
  }
  return sum * 5.6;
}

// Devuelve color y opacidad de una placa. layer < 0 es la placa entera
vec4 traceSlab(vec3 origin, vec3 direction, int layer, float rough) {
  float offset = layer < 0 ? 0.0 : (float(layer) - 1.5) * uExplode * 0.62;
  vec3 o = toSlab * origin - vec3(0.0, 0.0, offset);
  vec3 d = toSlab * direction;

  vec3 inverse = 1.0 / d;
  vec3 near = -inverse * o - abs(inverse) * vec3(uSize, DEPTH);
  vec3 far = -inverse * o + abs(inverse) * vec3(uSize, DEPTH);
  float t = max(max(near.x, near.y), near.z);
  float leave = min(min(far.x, far.y), far.z);
  if (t > leave || leave < 0.0) return vec4(0.0);

  float gap = 0.0;
  float closest = 1e3;
  for (int i = 0; i < 22; i++) {
    gap = slab(o + d * t);
    closest = min(closest, gap / t);
    if (gap < 0.0004 || t > leave) break;
    t += gap;
  }
  float pixel = 1.0 / uFocal;
  float cover = gap < 0.0004 ? 1.0 : clamp(1.0 - closest / pixel, 0.0, 1.0);
  if (cover <= 0.0) return vec4(0.0);

  vec3 p = o + d * min(t, leave);
  vec3 n = slabNormal(p);
  vec3 reflected = reflect(d, n) * toSlab; // transpuesta: de la placa al estudio
  float facing = max(dot(-d, n), 0.0);
  float fresnel = 0.035 + 0.965 * pow(1.0 - facing, 5.0);
  vec3 shine = studio(reflected) * fresnel;

  // La imagen se ve en las dos caras: al girar, la otra cara ya enseña lo siguiente
  float front = smoothstep(0.55, 0.98, abs(n.z));
  if (front < 0.995 || cover < 1.0) onEdge = true;
  vec2 inner = uSize - 0.035;
  vec2 q = vec2(p.x * sign(d.z) * -1.0, p.y);
  // El cristal desvía el rayo antes de llegar a la imagen
  vec3 bent = refract(d, n, 0.66);
  q += vec2(bent.x * sign(d.z) * -1.0, bent.y) / max(abs(bent.z), 0.2) * DEPTH * 0.8;
  float edge = roundRect(q, inner, CORNER * 0.6);
  vec2 uv = contentUv(clamp(q, -inner, inner), inner);

  if (layer >= 0 && uExplode > 0.001) {
    float inside = smoothstep(pixel * t, -pixel * t, edge);
    vec4 drawn = texture(uLayers, vec3(clamp(q / inner * vec2(0.5, -0.5) + 0.5, 0.0, 1.0), float(layer)));
    float power = uActive[layer];
    vec3 ink = mix(vec3(1.0), vec3(0.02), uHouse);
    vec3 line = ink * drawn.a * inside * mix(0.16, 1.5 - uHouse * 0.5, power);
    float rim = 1.0 - front;
    vec3 glass = shine * 0.6 + rim * mix(vec3(0.07), vec3(1.0, 0.9, 0.76) * 0.9, power) * (1.0 - uHouse * 0.6);
    float solid = clamp(drawn.a * inside * mix(0.3, 1.0, power) + rim * 0.6 + 0.1 + fresnel, 0.0, 1.0);
    // Al separarse, la imagen original se apaga en la capa de delante
    vec3 old = image(uv, 1.0) * inside * uPower * (1.0 - smoothstep(0.0, 0.5, uExplode)) * (layer == 3 ? 1.0 : 0.0);
    float body = max(solid * smoothstep(0.0, 0.25, uExplode), (1.0 - smoothstep(0.0, 0.5, uExplode)) * (layer == 3 ? 1.0 : 0.0));
    return vec4((line + glass) * smoothstep(0.0, 0.25, uExplode) + old + shine * (1.0 - smoothstep(0.0, 0.25, uExplode)), body) * cover;
  }

  float blur = 0.0;
  vec3 emitted;
  if (uMacro > 0.01 && rough == 0.0) {
    float focus = abs(t - uDistance) / uDistance;
    blur = clamp(focus * 1.7 - 0.12, 0.0, 1.0);
    float size = uv.x * COLUMNS;
    float visible = smoothstep(0.17, 0.07, fwidth(size)) * uMacro;
    emitted = mix(image(uv, blur * 3.0), pixels(uv, inner, blur * 0.85), visible);
  } else {
    float width = float(textureSize(uContent, 0).x);
    float spread = 1.0 / max(abs(d.z), 0.25);
    float lod = log2(max(width * t * pixel * spread / (inner.x * 2.0), 1.0)) - 0.4;
    emitted = image(uv, max(lod, 0.0) + rough);
  }
  float lit = smoothstep(0.004 + rough * 0.02, -0.002 - rough * 0.02, edge) * front;
  // El canto conduce la luz de la imagen, como el metacrilato
  vec3 leak = image(uv, 6.0) * (1.0 - front) * 1.6;
  vec3 result = (emitted * lit + leak) * uPower + shine + vec3(0.004);
  return vec4(result, 1.0) * cover;
}

vec4 traceAll(vec3 origin, vec3 direction, float rough) {
  if (uExplode < 0.001) return traceSlab(origin, direction, -1, rough);
  vec4 sum = vec4(0.0);
  bool forward = (toSlab * direction).z < 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 one = traceSlab(origin, direction, forward ? 3 - i : i, rough);
    sum += one * (1.0 - sum.a);
  }
  return sum;
}

// Halo: la luz de la pantalla en el aire y en la lente
vec3 halo(vec3 origin, vec3 direction) {
  vec3 o = toSlab * origin;
  vec3 d = toSlab * direction;
  float t = max(-dot(o, d), 0.0);
  vec3 p = o + d * t;
  float away = max(length(max(abs(p) - vec3(uSize, 0.0), 0.0)), 0.0);
  vec3 glow = image(contentUv(clamp(p.xy, -uSize, uSize) * vec2(d.z > 0.0 ? -1.0 : 1.0, 1.0), uSize), 7.0);
  return glow * (0.05 * exp(-away * 1.3) + 0.09 * exp(-away * 7.0)) * uPower * (1.0 - uExplode) * (1.0 - uHouse * 0.75) * (1.0 - uMacro * 0.7);
}

vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main() {
  float cy = cos(uYaw), sy = sin(uYaw);
  toSlab = mat3(cy, 0.0, sy, 0.0, 1.0, 0.0, -sy, 0.0, cy);

  vec2 pixel = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 offset = (pixel - uCenter) / uFocal;
  float ce = cos(uElevation), se = sin(uElevation);
  vec3 forward = vec3(0.0, -se, -ce);
  vec3 up = vec3(0.0, ce, -se);
  vec3 target = uTarget * toSlab;
  vec3 origin = target - forward * uDistance;
  vec3 direction = normalize(forward + vec3(offset.x, 0.0, 0.0) - up * offset.y);

  onEdge = false;
  vec4 object = traceAll(origin, direction, 0.0);
  if (onEdge && !uQuick) {
    for (int i = 0; i < 4; i++) {
      vec2 nudge = vec2(i == 0 || i == 3 ? 0.375 : -0.375, i < 2 ? 0.125 : -0.375) + vec2(0.0, i == 0 ? 0.25 : 0.0);
      object += min(traceAll(origin, normalize(direction + (vec3(nudge.x, 0.0, 0.0) - up * nudge.y) / uFocal), 0.0), 3.0);
    }
    object /= 5.0;
  }

  // Fondo: ciclorama con una luz suave detrás de la placa
  float spot = exp(-dot(offset * vec2(0.9, 1.3), offset * vec2(0.9, 1.3)) * 5.0);
  vec3 wall = mix(vec3(0.0009, 0.0009, 0.0011) + vec3(0.0085, 0.008, 0.0082) * spot, vec3(0.5, 0.49, 0.475) + 0.16 * spot, uHouse);
  vec3 result = wall;

  // Mesa pulida: refleja la placa algo borrosa y pierde nitidez con la distancia
  float table = -uSize.y - 0.05;
  if (object.a < 0.999 && direction.y < -0.0005 && origin.y > table) {
    float t = (table - origin.y) / direction.y;
    vec3 p = origin + direction * t;
    vec3 bounce = vec3(direction.x, -direction.y, direction.z);
    float grain = hash(floor(pixel)) - 0.5;
    bounce = normalize(bounce + vec3(grain * 0.004, (hash(floor(pixel) + 7.0) - 0.5) * 0.009, 0.0));
    float fresnel = 0.1 + 0.9 * pow(1.0 - max(-direction.y, 0.0), 5.0);
    vec4 mirrored = traceAll(p, bounce, 2.4);
    float fade = exp(-dot(p.xz, p.xz) * 0.03);
    vec3 near = toSlab * p;
    float contact = exp(-max(length(max(abs(near.xz) - vec2(uSize.x, DEPTH), 0.0)), 0.0) * 5.0);
    vec3 surface = wall * mix(1.0, 1.0 - 0.45 * contact, uHouse);
    vec3 spill = image(vec2(0.5, uScroll * (1.0 - uWindow) + uWindow * 0.75), 8.0) * uPower * (1.0 - uExplode);
    surface += spill * 0.05 * exp(-dot(near.xz, near.xz) * 0.35) * (1.0 - uHouse * 0.7);
    result = mix(surface, surface * (1.0 - mirrored.a * fresnel) + mirrored.rgb * fresnel * 1.25, fade);
  }

  result += halo(origin, direction);
  result = result * (1.0 - object.a) + object.rgb;

  vec2 lens = pixel / uResolution - 0.5;
  result *= 1.0 - dot(lens, lens) * mix(0.75, 0.25, uHouse);
  result = pow(film(result * 1.15), vec3(1.0 / 2.2));
  result += (hash(pixel + fract(uTime) * 91.0) - 0.5) * 0.02;
  color = vec4(result, 1.0);
}`;

// Imagen de portada: el nombre detrás y el retrato delante, con volumen
export const PORTRAIT_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uRect;            // hueco del retrato en la imagen, de 0 a 1
uniform float uAspect;
uniform vec2 uTurn;
uniform sampler2D uRelief;
out vec2 vUv;
out vec3 vNormal;

const int COLUMNS = 120;
const int ROWS = 148;

void main() {
  int cell = gl_VertexID / 6;
  int corner = gl_VertexID % 6;
  ivec2 grid = ivec2(cell % COLUMNS, cell / COLUMNS);
  grid += ivec2(corner == 1 || corner == 3 || corner == 4 ? 1 : 0, corner == 2 || corner == 4 || corner == 5 ? 1 : 0);
  vUv = vec2(grid) / vec2(COLUMNS, ROWS);

  vec3 relief = textureLod(uRelief, vUv, 0.0).rgb;
  float depth = relief.b * 0.5 - 0.36 + 0.12;
  vec2 pivot = vec2(0.49, 0.56);
  vec2 turn = uTurn * mix(1.0, 0.25, smoothstep(0.62, 0.82, vUv.y));
  mat3 yaw = mat3(cos(turn.x), 0.0, -sin(turn.x), 0.0, 1.0, 0.0, sin(turn.x), 0.0, cos(turn.x));
  mat3 pitch = mat3(1.0, 0.0, 0.0, 0.0, cos(turn.y), -sin(turn.y), 0.0, sin(turn.y), cos(turn.y));
  float tall = 398.0 / 326.0;
  vec3 place = pitch * yaw * vec3((vUv - pivot) * vec2(1.0, tall), depth);
  vec2 normal = relief.rg * 2.0 - 1.0;
  vNormal = pitch * yaw * vec3(normal, sqrt(max(0.0, 1.0 - dot(normal, normal))));

  float zoom = 2.6 / (2.6 - place.z);
  vec2 p = uRect.xy + (pivot + place.xy * zoom / vec2(1.0, tall)) * uRect.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, p.y * 2.0 - 1.0, -place.z, 1.0);
}`;

export const PORTRAIT_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uPhoto;
uniform vec3 uLight;
in vec2 vUv;
in vec3 vNormal;
out vec4 color;

void main() {
  vec4 photo = texture(uPhoto, vUv);
  float fade = smoothstep(0.02, 0.2, vUv.x) * smoothstep(0.98, 0.8, vUv.x);
  float alpha = smoothstep(0.35, 0.75, photo.a) * fade;
  if (alpha < 0.02) discard;
  // Luz envolvente: la foto ya trae sus sombras y una luz dura las duplicaría
  float key = dot(normalize(vNormal), normalize(uLight)) * 0.5 + 0.5;
  float tone = photo.r / max(photo.a, 0.01);
  vec3 lit = tone * (vec3(0.2, 0.205, 0.22) + vec3(1.0, 0.95, 0.89) * key * key * 0.95);
  lit *= mix(1.0, 0.35, smoothstep(0.72, 1.0, vUv.y));
  color = vec4(lit * alpha, alpha);
}`;

export const COPY_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uResolution;
out vec4 color;
void main() { color = vec4(texture(uImage, gl_FragCoord.xy / uResolution).rgb, 1.0); }`;
