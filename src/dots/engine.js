import { createRenderer } from "./renderer";
import { ICONS, drawnShape, imageShape, portraitShape, screenShape, textShape } from "./shapes";
import { PALETTES, isLightInk, mixColors, toCss } from "./palettes";

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (t) => t * t * (3 - 2 * t);

const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Radio del punto por el que se entra, en píxeles, justo antes de empezar a crecer
const SEED = 2.6;

// Pupila del retrato: posición en la foto y profundidad (ver relieve.webp)
const PUPIL = { x: 0.379, y: 0.413, depth: -0.019 };

// Las secciones se marcan en el HTML con data-scene y el hueco de los puntos con data-dots.
// Cada sección se monta sobre el final de la anterior (ver scenes.css). Mientras las dos están
// fijas en pantalla la cámara entra por un punto de la primera y dentro está la segunda.
function readTimeline() {
  const viewport = window.innerHeight;
  const elements = [...document.querySelectorAll("[data-scene]")];
  const tops = elements.map((element) => element.getBoundingClientRect().top + window.scrollY);

  return elements.map((element, position) => {
    const next = elements[position + 1];
    const view = element.querySelector(".scene-view");
    const slot = element.querySelector("[data-dots]");
    const previousEnd = position ? tops[position - 1] + elements[position - 1].offsetHeight - viewport : 0;
    const enter = position ? tops[position] : 0; // empieza a verse dentro del punto
    const start = position ? previousEnd : 0; // ocupa toda la pantalla
    const end = next ? tops[position + 1] : Infinity; // empieza el viaje a la siguiente

    // Dentro de una sección con varias figuras, cada una ocupa su tramo
    const names = element.dataset.figures.split(" ");
    const length = (end - start) / names.length;
    const steps = names.map((name, index) => {
      const gap = names.length > 1 ? length * 0.22 : 0;
      return {
        name,
        index,
        scene: element.dataset.scene,
        start: index ? start + length * index + gap : start,
        end: index < names.length - 1 ? start + length * (index + 1) - gap : end,
      };
    });

    const focus = (element.dataset.focus ?? "0.5 0.5").split(" ").map(Number);
    return { element, view, slot, focus, steps, enter, start, end, scene: element.dataset.scene, image: slot.querySelector("img") };
  });
}

export function createEngine(canvas, { onStep, getTheme }) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isSmall = window.innerWidth < 800;
  const count = isSmall ? 9000 : 20000;
  const renderer = createRenderer(canvas, count);
  const shapes = {};
  const root = document.documentElement;

  let scenes = [];
  let frameId = null;
  let destroyed = false;
  let last = performance.now();
  let intro = reduced ? 1 : 0;
  let thanks = 0;
  let thanksTarget = 0;
  let activeStep = null;
  let diving = null;
  let lastNav = "";
  let paintedTheme = -1;
  let lastHeight = 0;
  let themeMix = getTheme() === "dark" ? 1 : 0;

  const mouse = { x: 0, y: 0, lastX: 0, lastY: 0, seen: false };
  const look = [0, 0];
  const click = { x: 0, y: 0, time: -100 };

  const paletteOf = (scene) => {
    const { light, dark } = PALETTES[scene];
    return {
      background: mixColors(light.background, dark.background, themeMix),
      ink: mixColors(light.ink, dark.ink, themeMix),
    };
  };

  const paint = (element, { background, ink }) => {
    element.style.setProperty("--fondo", toCss(background));
    element.style.setProperty("--tinta", toCss(ink));
  };

  const rectOf = (element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [left, top, width, height];
  };

  const measure = () => {
    scenes = readTimeline();
    diving = null;
    lastHeight = root.scrollHeight;
    renderer?.resize();
  };

  const locate = (scroll) => {
    const last = scenes.findLastIndex((scene) => scroll >= scene.enter);
    const scene = scenes[Math.max(0, last)];
    const dive = scene.start > scene.enter ? clamp((scroll - scene.enter) / (scene.start - scene.enter)) : 1;
    if (last < 1 || dive === 1) return { scene, dive: 1 };
    return { scene: scenes[last - 1], next: scene, dive: reduced ? Math.round(dive) : dive };
  };

  // Dentro de una sección, los puntos pasan de una figura a la siguiente
  const figuresAt = ({ steps }, scroll) => {
    const index = Math.max(0, steps.findLastIndex((step) => scroll >= step.start));
    const from = steps[index];
    const to = steps[index + 1] ?? from;
    let mix = to === from ? 0 : clamp((scroll - from.end) / (to.start - from.end));
    if (reduced) mix = Math.round(mix);
    return { from, to, mix };
  };

  // Lugar de la pantalla por el que se entra. En el retrato es la pupila
  const focusOf = (scene) => {
    const [left, top, width, height] = rectOf(scene.slot);
    if (scene.scene !== "retrato") return [left + scene.focus[0] * width, top + scene.focus[1] * height];
    const near = 2.6 / (2.6 - PUPIL.depth - 0.12);
    return [
      left + width * (0.49 + (PUPIL.x - 0.49) * near),
      top + height * (0.56 + (PUPIL.y - 0.56) * near),
    ];
  };

  // Coloca el HTML de cada sección: la que se deja atrás se agranda y la nueva sale de un punto
  const place = (scene, visible, scale = 1, focus = [0, 0], { opacity = 1, reach = 0 } = {}) => {
    const { style } = scene.view;
    style.opacity = visible ? opacity : 0;
    style.pointerEvents = visible && opacity > 0.5 ? "" : "none";
    style.transformOrigin = `${focus[0]}px ${focus[1]}px`;
    style.transform = scale === 1 ? "" : `scale(${scale})`;
    style.willChange = scale === 1 ? "" : "transform";
    // Contacto es más alto que la pantalla: sin recorte asomaría por fuera del círculo
    style.clipPath = scale < 1 ? `circle(${reach}px at ${focus[0]}px ${focus[1]}px)` : "";
  };

  const update = (now) => {
    frameId = requestAnimationFrame(update);
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (root.scrollHeight !== lastHeight) measure();

    const scroll = window.scrollY;
    const { scene, next, dive } = locate(scroll);

    /* Color de fondo y tinta de cada sección */
    const themeTarget = getTheme() === "dark" ? 1 : 0;
    themeMix = reduced ? themeTarget : themeMix + (themeTarget - themeMix) * (1 - Math.exp(-delta * 7));
    if (Math.abs(themeTarget - themeMix) < 0.004) themeMix = themeTarget;
    const palette = paletteOf(scene.scene);
    if (paintedTheme !== themeMix) {
      paintedTheme = themeMix;
      lastNav = "";
      scenes.forEach((item) => paint(item.element, paletteOf(item.scene)));
    }

    /* Viaje hacia dentro */
    if (diving !== `${scene.scene} ${next?.scene}`) {
      diving = `${scene.scene} ${next?.scene}`;
      scenes.forEach((item) => place(item, item === scene || item === next));
      if (next) next.focusPoint = focusOf(scene);
    }

    let focus = [0, 0];
    let radius = 0;
    let zoom = 1;
    if (next) {
      focus = next.focusPoint;
      const reach = Math.hypot(Math.max(focus[0], window.innerWidth - focus[0]), Math.max(focus[1], window.innerHeight - focus[1])) + 2;
      // Velocidad constante para el ojo: el tamaño se multiplica, no se suma
      const travel = dive * 0.35 + smoother(dive) * 0.65;
      zoom = (reach / SEED) ** travel;
      radius = SEED * zoom * clamp(dive * 14);
      place(scene, dive < 1, zoom, focus, { opacity: 1 - clamp((zoom - 1.3) / 2.2) });
      place(next, dive > 0, Math.max(0.0001, zoom / (reach / SEED)), focus, { reach });
    }

    // El menú usa los colores de lo que tiene debajo
    const covered = next && radius > Math.hypot(focus[0] - window.innerWidth / 2, focus[1]);
    const nav = covered ? next.scene : scene.scene;
    if (nav !== lastNav) {
      lastNav = nav;
      paint(root, paletteOf(nav));
    }

    const current = next && dive > 0.6 ? next : scene;
    const figures = figuresAt(current, scroll);
    const step = figures.mix > 0.5 ? figures.to : figures.from;
    if (step !== activeStep) {
      activeStep = step;
      onStep({ scene: step.scene, index: step.index });
    }

    if (!renderer) return;

    // La captura real aparece cuando los puntos ya la han formado
    const margin = window.innerHeight * 0.2;
    const sharpness = ({ image, start, end }) => {
      if (!image) return 0;
      const sharp = smooth(clamp((scroll - start) / margin)) * smooth(clamp((end - scroll) / margin));
      image.style.opacity = sharp;
      return sharp;
    };

    renderer.relax(delta);
    renderer.fill(palette.background, [0, 0, 1e5]);

    /* Ratón: empuja los puntos, gira la cabeza y mueve la luz */
    if (mouse.seen && !reduced) {
      const velocityX = mouse.x - mouse.lastX;
      const velocityY = mouse.y - mouse.lastY;
      if (velocityX || velocityY) renderer.push(mouse.x, mouse.y, velocityX, velocityY);
      mouse.lastX = mouse.x;
      mouse.lastY = mouse.y;
    }
    const seconds = now / 1000;
    const idle = mouse.seen || reduced ? 0 : 1;
    const targetX = idle ? Math.sin(seconds * 0.7) * 0.8 : (mouse.x / window.innerWidth) * 2 - 1;
    const targetY = idle ? Math.sin(seconds * 0.45) * 0.3 : (mouse.y / window.innerHeight) * 2 - 1;
    if (!reduced) {
      const follow = 1 - Math.exp(-delta * 4);
      look[0] += (targetX - look[0]) * follow;
      look[1] += (targetY - look[1]) * follow;
    }

    intro = Math.min(1, intro + delta / 2);
    thanks += (thanksTarget - thanks) * (reduced ? 1 : 1 - Math.exp(-delta * 2.5));

    const drawScene = (item, { burst, scatter, facing }) => {
      const { from, to, mix } = figuresAt(item, scroll);
      const colors = paletteOf(item.scene);
      const describe = (name) => ({
        shape: shapes[name],
        rect: rectOf(item.slot),
        wave: name === "pantalla" && !reduced ? 1 : 0,
        face: name === "retrato" ? 1 : 0,
        alpha: 1 - sharpness(item),
      });
      // Al enviar el formulario, los puntos del saludo se transforman en "¡Gracias!"
      const saysThanks = item.scene === "contacto" && thanks > 0.002;
      const target = saysThanks ? "gracias" : to.name;
      if (!shapes[from.name] || !shapes[target]) return;

      const lamp = [look[0] * 1.5 * facing, look[1] * 1.1 * facing - 0.15, 0.75];
      const strength = Math.hypot(...lamp);
      renderer.draw({
        from: describe(from.name),
        to: describe(target),
        mix: saysThanks ? thanks : from.name === target ? 0 : mix,
        light: isLightInk(colors) ? 1 : 0,
        time: reduced ? 0 : seconds,
        intro,
        turn: [look[0] * 0.6 * facing, look[1] * 0.34 * facing],
        lamp: lamp.map((axis) => axis / strength),
        click: [click.x, click.y, reduced ? 100 : (now - click.time) / 1000],
        ink: colors.ink,
        focus,
        burst,
        scatter,
      });
    };

    // Antes de entrar por la pupila, la cabeza se pone de frente
    if (dive < 1 || !next) {
      const facing = next ? 1 - smooth(clamp(dive * 5)) : 1;
      drawScene(scene, { burst: next ? Math.min(1.6, (zoom - 1) * 0.025) : 0, scatter: 0, facing });
    }
    if (next && dive > 0) {
      renderer.fill(paletteOf(next.scene).background, [...focus, dive === 1 ? 1e5 : radius]);
      drawScene(next, { burst: 0, scatter: reduced ? 0 : (1 - dive) ** 2 * 0.9, facing: smooth(dive) });
    }
  };

  const onPointerMove = (event) => {
    if (!mouse.seen) {
      mouse.lastX = event.clientX;
      mouse.lastY = event.clientY;
      mouse.seen = true;
    }
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  };

  const onPointerDown = (event) => {
    if (event.target.closest("a, button, input, textarea, label, dialog")) return;
    click.x = event.clientX;
    click.y = event.clientY;
    click.time = performance.now();
  };

  // Con el tabulador se puede llegar a una sección que aún está dentro de un punto: se va hasta ella
  const onFocus = (event) => {
    const scene = scenes.find(({ element }) => element.contains(event.target));
    if (scene && (window.scrollY < scene.start || window.scrollY > scene.end)) window.scrollTo(0, scene.start + 1);
  };

  const loadShapes = async () => {
    await document.fonts.load('900 100px "Archivo Variable"', "Hola{}¡");
    const add = (name, shape) => {
      if (!destroyed) shapes[name] = renderer.addShape(shape);
    };

    add("retrato", await portraitShape("/retrato.webp", "/relieve.webp", count));
    add("pantalla", screenShape(count, window.innerWidth / window.innerHeight));
    root.classList.add("puntos-listos");
    last = performance.now();

    for (const name of Object.keys(ICONS)) add(name, drawnShape(ICONS[name], count));
    add("contacto", textShape("¿Hablamos?", count));
    add("gracias", textShape("¡Gracias!", count));

    const withImage = scenes.filter(({ image }) => image);
    await Promise.all(withImage.map(async ({ scene, image }) => add(scene, await imageShape(image.src, count))));
  };

  measure();
  root.classList.toggle("sin-puntos", !renderer);
  if (renderer) loadShapes().catch(() => root.classList.add("sin-puntos"));
  frameId = requestAnimationFrame(update);

  window.addEventListener("resize", measure);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("focusin", onFocus);

  return {
    count,
    setThanks(value) { thanksTarget = value ? 1 : 0; },
    scrollOf(scene, index) {
      const { steps } = scenes.find((item) => item.scene === scene);
      const step = steps[index];
      return (step.start + step.end) / 2;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocus);
      renderer?.destroy();
    },
  };
}
