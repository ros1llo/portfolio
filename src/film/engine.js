import { createRenderer } from "./renderer";
import { coverImage, layerImages, loadImage, messageImage } from "./images";
import { SHOTS } from "./shots";

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (t) => t * t * (3 - 2 * t);
const mixNumber = (a, b, t) => a + (b - a) * t;
const mixList = (a, b, t) => a.map((value, i) => mixNumber(value, b[i], t));

// Las secciones se marcan en el HTML con data-scene y el hueco de la placa con data-stage.
// Cada sección se monta sobre el final de la anterior (ver scenes.css): mientras las dos están
// fijas en pantalla, la cámara pasa de un plano al otro.
function readTimeline() {
  const viewport = window.innerHeight;
  const elements = [...document.querySelectorAll("[data-scene]")];
  const tops = elements.map((element) => element.getBoundingClientRect().top + window.scrollY);

  return elements.map((element, position) => ({
    element,
    id: element.dataset.scene,
    parts: Number(element.dataset.parts ?? 1),
    view: element.querySelector(".scene-view"),
    stage: element.querySelector("[data-stage]"),
    enter: position ? tops[position] : 0,
    start: position ? tops[position - 1] + elements[position - 1].offsetHeight - viewport : 0,
    end: tops[position + 1] ?? Infinity,
  }));
}

export function createEngine(canvas, { name, projects, services, onStep, getTheme }) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isSmall = window.innerWidth < 800;
  const root = document.documentElement;
  let renderer = null;
  try {
    renderer = createRenderer(canvas);
  } catch (error) {
    console.error(error);
  }

  const contents = {};
  let cover = null;
  let layers = null;
  let scenes = [];
  let frameId = null;
  let destroyed = false;
  let last = performance.now();
  let lastHeight = 0;
  let lastStep = "";
  let house = getTheme() === "light" ? 1 : 0;
  let intro = reduced ? 1 : 0;
  let sent = false;
  // Con pantallas muy densas no hace falta dibujar todos los píxeles; con las normales, sí
  const full = window.devicePixelRatio > 1.4 ? 0.8 : 1;
  let quality = full;
  let slowFrames = 0;
  // Equipo lento: menos resolución mientras algo se mueve y toda en cuanto se para
  let slow = renderer?.isSoftware ?? false;
  let lastState = "";
  let changedAt = 0;
  let isSharp = false;
  let painted = [9, 9]; // fuera de rango: aún no se ha pintado
  if (slow) quality = full * 0.6;
  let seen = false;
  const pointer = [0, 0];
  const mouse = [0, 0];
  const active = services.map(() => 0);

  const measure = () => {
    scenes = readTimeline();
    lastHeight = root.scrollHeight;
    lastState = "";
    renderer?.resize(quality);
  };

  const locate = (scroll) => {
    const index = Math.max(0, scenes.findLastIndex((scene) => scroll >= scene.enter));
    const scene = scenes[index];
    const travel = scene.start > scene.enter ? clamp((scroll - scene.enter) / (scene.start - scene.enter)) : 1;
    if (index === 0 || travel === 1) return { scene, travel: 0 };
    return { scene: scenes[index - 1], next: scene, travel: reduced ? Math.round(travel) : travel };
  };

  const progressOf = ({ start, end, parts }, scroll) => (
    end === Infinity || !parts ? 0 : clamp((scroll - start) / (end - start))
  );

  // Convierte el plano de una sección en una cámara que encaja la placa en su hueco del HTML
  const cameraOf = (scene, scroll) => {
    const shot = SHOTS[scene.id];
    const box = scene.stage.getBoundingClientRect();
    const size = isSmall && shot.small ? shot.small : shot.size;
    const focal = 1.35 * Math.max(window.innerWidth, window.innerHeight);
    const progress = progressOf(scene, scroll);
    const fill = isSmall && shot.macro ? shot.fill * 1.7 : shot.fill;
    const perPixel = Math.max((size[0] * 2) / box.width, (size[1] * 2) / box.height) / fill;
    return {
      size,
      focal,
      distance: focal * perPixel,
      center: [box.left + box.width / 2, box.top + box.height / 2],
      yaw: shot.yaw * (isSmall && !shot.macro ? 0.75 : 1) + (reduced ? 0 : shot.drift * progress),
      elevation: shot.elevation,
      target: isSmall && shot.small && shot.target ? [-0.32, 0.2, 0] : (shot.target ?? [0, 0, 0]),
      macro: shot.macro ?? 0,
      explode: shot.explode ?? 0,
      scroll: smooth(progress),
      content: scene.id === "contacto" && sent ? "gracias" : scene.id,
    };
  };

  const isSameImage = (a, b) => a === b || (a === "portada" && b === "pixeles") || b === "servicios";

  const blend = (a, b, t) => {
    const s = smooth(t);
    const flip = !isSameImage(a.content, b.content);
    let yaw = mixNumber(a.yaw, b.yaw + (flip ? Math.PI : 0), s);
    const half = flip && yaw > Math.PI / 2;
    if (half) yaw -= Math.PI;
    const near = half || (!flip && t >= 1) ? b : a;
    return {
      ...near,
      yaw,
      size: mixList(a.size, b.size, s),
      center: mixList(a.center, b.center, s),
      distance: Math.exp(mixNumber(Math.log(a.distance), Math.log(b.distance), s)),
      elevation: mixNumber(a.elevation, b.elevation, s),
      target: mixList(a.target, b.target, s),
      macro: b.macro || a.macro ? 1 : 0,
      explode: b.explode ? smooth(clamp(t * 1.5 - 0.5)) : a.explode * (1 - smooth(clamp(t * 2.4))),
    };
  };

  const show = (scene, opacity, shift) => {
    const { style } = scene.view;
    style.opacity = opacity;
    style.pointerEvents = opacity > 0.5 ? "" : "none";
    style.setProperty("--shift", reduced ? 0 : shift);
  };

  const update = (now) => {
    frameId = requestAnimationFrame(update);
    const elapsed = now - last;
    const delta = Math.min(0.05, elapsed / 1000);
    last = now;
    if (root.scrollHeight !== lastHeight) measure();

    const scroll = window.scrollY;
    const { scene, next, travel } = locate(scroll);

    // El texto que se va se apaga antes de que entre el siguiente
    scenes.forEach((item) => {
      if (item === scene) show(item, 1 - smooth(clamp(travel * 3.2)), -travel);
      else if (item === next) show(item, smooth(clamp((travel - 0.68) * 3.2)), 1 - travel);
      else show(item, 0, 1);
    });

    const current = next && travel > 0.6 ? next : scene;
    const index = Math.min(current.parts - 1, Math.floor(progressOf(current, scroll) * current.parts));
    if (lastStep !== current.id + index) {
      lastStep = current.id + index;
      onStep({ scene: current.id, index });
    }

    if (!renderer || !cover) return;

    slowFrames = elapsed > 24 && elapsed < 200 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5);
    if (slowFrames > 30 && quality > full * 0.55) {
      quality *= 0.8;
      slowFrames = 0;
      slow = true;
    }

    const follow = 1 - Math.exp(-delta * 3.5);
    const seconds = now / 1000;
    if (!reduced) {
      const idle = slow ? [0, 0] : [Math.sin(seconds * 0.5) * 0.7, Math.sin(seconds * 0.37) * 0.3];
      pointer.forEach((value, i) => { pointer[i] = value + ((seen ? mouse[i] : idle[i]) - value) * follow; });
    }
    house += ((getTheme() === "light" ? 1 : 0) - house) * (reduced ? 1 : 1 - Math.exp(-delta * 4));
    intro = Math.min(1, intro + Math.min(elapsed, 250) / 1800);
    services.forEach((_, i) => { active[i] += ((current.id === "servicios" && i === index ? 1 : 0) - active[i]) * (1 - Math.exp(-delta * 7)); });

    const from = cameraOf(scene, scroll);
    const shot = next ? blend(from, cameraOf(next, scroll), travel) : from;
    if (shot.content === "servicios") shot.scroll = 1;
    const id = shot.content === "pixeles" ? "portada" : shot.content === "servicios" ? "seggno" : shot.content;
    const content = contents[id];

    // Al abrir la web, la placa se enciende
    const warm = smooth(intro);
    const flicker = intro < 0.5 && !reduced && !slow ? 0.75 + 0.25 * Math.sin(intro * 90) : 1;
    const steady = shot.macro ? 0.12 : 1;

    if (slow) {
      const state = [scroll, ...pointer, house, intro, ...active, Object.keys(contents).length, Boolean(layers), sent, window.innerWidth]
        .map((value) => Math.round(value * 250)).join();
      if (state !== lastState) {
        lastState = state;
        changedAt = now;
        isSharp = false;
      }
      if (isSharp) return; // nada ha cambiado: se queda la imagen nítida
      isSharp = now - changedAt > 160;
    }
    renderer.resize(slow && isSharp ? full : quality);

    // Girar la cara cuesta: solo si el ratón se ha movido y, en equipos lentos, al pararse
    const turned = Math.abs(pointer[0] - painted[0]) + Math.abs(pointer[1] - painted[1]) > 0.003;
    if (id === "portada" && turned && (!slow || isSharp || painted[0] > 1)) {
      painted = [...pointer];
      cover.paint([pointer[0] * 0.42, pointer[1] * 0.22], [pointer[0] * 1.3 + 0.25, pointer[1] * 0.8 - 0.35, 0.6]);
    }

    renderer.draw({
      ...shot,
      content: content?.texture,
      window: content ? Math.min(1, (content.ratio * (shot.size[1] - 0.035)) / (shot.size[0] - 0.035)) : 1,
      scroll: shot.scroll,
      layers,
      active: [...active].reverse(),
      yaw: shot.yaw + pointer[0] * 0.13 * steady + (1 - warm) * -0.5,
      elevation: shot.elevation + pointer[1] * 0.05 * steady,
      lamp: [pointer[0] + (1 - warm) * -2, pointer[1]],
      power: (id === "contacto" || id === "gracias" ? 0.85 : 1.55) * (content ? 1 : 0) * warm * flicker,
      house,
      quick: slow && !isSharp,
      time: reduced || slow ? 0 : seconds,
    });
  };

  const onPointerMove = (event) => {
    if (event.pointerType === "touch") return;
    seen = true;
    mouse[0] = (event.clientX / window.innerWidth) * 2 - 1;
    mouse[1] = (event.clientY / window.innerHeight) * 2 - 1;
  };

  // Con el tabulador se puede llegar a una sección que aún no está en pantalla: se va hasta ella
  const onFocus = (event) => {
    const scene = scenes.find(({ element }) => element.contains(event.target));
    if (scene && (window.scrollY < scene.start || window.scrollY > scene.end)) window.scrollTo(0, scene.start + 1);
  };

  const loadImages = async () => {
    const [photo, relief] = await Promise.all([
      loadImage("/retrato.webp"),
      loadImage("/relieve.webp"),
      document.fonts.load('620 100px "Archivo Variable"', "Hola¿¡"),
    ]);
    if (destroyed) return;
    const { image, rect } = coverImage(name, isSmall);
    cover = renderer.createCover(image, photo, relief, rect);
    contents.portada = { texture: cover.texture, ratio: 9 };
    last = performance.now();

    // De atrás hacia delante: diseño, SEO, web y código
    layers = renderer.uploadLayers(layerImages([...services].reverse()));
    contents.contacto = { texture: renderer.upload(messageImage("¿Hablamos?")), ratio: 9 };
    contents.gracias = { texture: renderer.upload(messageImage("¡Gracias!")), ratio: 9 };

    await Promise.all(projects.map(async ({ id, screen }) => {
      const capture = await loadImage(screen);
      if (!destroyed) contents[id] = { texture: renderer.upload(capture), ratio: capture.width / capture.height };
    }));
  };

  measure();
  root.classList.toggle("sin-pelicula", !renderer);
  if (renderer) {
    loadImages().catch((error) => {
      console.error(error);
      root.classList.add("sin-pelicula");
    });
  }
  frameId = requestAnimationFrame(update);

  window.addEventListener("resize", measure);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("focusin", onFocus);

  return {
    setSent(value) { sent = value; },
    scrollOf(id, index) {
      const { start, end, parts } = scenes.find((scene) => scene.id === id);
      return start + ((end - start) * (index + 0.5)) / parts;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("focusin", onFocus);
      renderer?.destroy();
    },
  };
}
