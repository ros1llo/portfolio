import { createRenderer } from "./renderer";
import { ICONS, drawnShape, imageShape, portraitShape, screenShape, textShape } from "./shapes";
import { PALETTES, isLightInk, mixColors, toCss } from "./palettes";

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (t) => t * t * (3 - 2 * t);

// Los huecos se marcan en el HTML con data-dots="nombre" y las secciones con data-scene.
// Mientras una sección está fija en pantalla su figura se queda quieta; en el tramo entre
// una sección y la siguiente, los puntos viajan de un hueco al otro.
function readTimeline() {
  const steps = [];
  const viewport = window.innerHeight;

  document.querySelectorAll("[data-scene]").forEach((section) => {
    const top = section.getBoundingClientRect().top + window.scrollY;
    const start = steps.length ? top : 0;
    const end = Math.max(start, top + section.offsetHeight - viewport);
    const names = section.dataset.figures.split(" ");
    const slot = section.querySelector("[data-dots]");
    const image = slot.querySelector("img");
    const length = (end - start) / names.length;

    names.forEach((name, index) => {
      // Dentro de una sección con varias figuras, cada una ocupa su tramo
      const gap = names.length > 1 ? length * 0.22 : 0;
      steps.push({
        name,
        slot,
        image,
        section,
        index,
        scene: section.dataset.scene,
        start: start + length * index + (index > 0 ? gap : 0),
        end: start + length * (index + 1) - (index < names.length - 1 ? gap : 0),
      });
    });
  });

  return steps;
}

export function createEngine(canvas, { onStep, getTheme }) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isSmall = window.innerWidth < 800;
  const count = isSmall ? 9000 : 20000;
  const renderer = createRenderer(canvas, count);
  const shapes = {};
  const root = document.documentElement;

  let steps = [];
  let frameId = null;
  let destroyed = false;
  let last = performance.now();
  let intro = reduced ? 1 : 0;
  let thanks = 0;
  let thanksTarget = 0;
  let activeStep = null;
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
    steps = readTimeline();
    lastHeight = root.scrollHeight;
    renderer?.resize();
  };

  const locate = (scroll) => {
    let index = steps.findIndex((step) => scroll < step.start) - 1;
    if (index === -2) index = steps.length - 1;
    index = Math.max(0, index);
    const from = steps[index];
    const to = steps[Math.min(index + 1, steps.length - 1)];
    const distance = to.start - from.end;
    let mix = distance > 0 ? clamp((scroll - from.end) / distance) : 0;
    if (reduced) mix = mix > 0.5 ? 1 : 0;
    return { from, to, mix };
  };

  // La captura real aparece cuando los puntos ya la han formado
  const sharpness = (step, scroll) => {
    if (!step.image) return 0;
    const margin = window.innerHeight * 0.22;
    return smooth(clamp((scroll - step.start) / margin)) * smooth(clamp((step.end + margin * 0.35 - scroll) / (margin * 0.6)));
  };

  const update = (now) => {
    frameId = requestAnimationFrame(update);
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (root.scrollHeight !== lastHeight) measure();

    const scroll = window.scrollY;
    const { from, to, mix } = locate(scroll);

    /* Color de fondo y tinta de cada sección */
    const themeTarget = getTheme() === "dark" ? 1 : 0;
    themeMix = reduced ? themeTarget : themeMix + (themeTarget - themeMix) * (1 - Math.exp(-delta * 7));
    if (Math.abs(themeTarget - themeMix) < 0.004) themeMix = themeTarget;
    const fromPalette = paletteOf(from.scene);
    const toPalette = paletteOf(to.scene);
    if (paintedTheme !== themeMix) {
      paintedTheme = themeMix;
      lastNav = "";
      steps.forEach(({ section, scene }) => paint(section, paletteOf(scene)));
    }

    // El borde entre dos colores es el borde entre las dos secciones.
    // El menú usa los colores de la sección que tiene debajo
    const edge = to.section === from.section ? window.innerHeight * 3 : to.section.getBoundingClientRect().top;
    const nav = edge < 60 ? to.scene : from.scene;
    if (nav !== lastNav) {
      lastNav = nav;
      paint(root, paletteOf(nav));
    }
    renderer?.drawBackground({ top: fromPalette.background, bottom: toPalette.background, edge });

    const step = mix > 0.5 ? to : from;
    if (step !== activeStep) {
      activeStep = step;
      onStep({ scene: step.scene, index: step.index });
    }

    const fromSharp = sharpness(from, scroll);
    const toSharp = to === from ? fromSharp : sharpness(to, scroll);
    if (renderer) {
      if (from.image) from.image.style.opacity = fromSharp;
      if (to.image) to.image.style.opacity = toSharp;
    }

    if (!renderer || !shapes[from.name] || !shapes[to.name]) return;

    /* Ratón */
    if (mouse.seen && !reduced) {
      const velocityX = mouse.x - mouse.lastX;
      const velocityY = mouse.y - mouse.lastY;
      if (velocityX || velocityY) renderer.push(mouse.x, mouse.y, velocityX, velocityY);
      mouse.lastX = mouse.x;
      mouse.lastY = mouse.y;
      look[0] += ((mouse.x / window.innerWidth) * 2 - 1 - look[0]) * 0.06;
      look[1] += ((mouse.y / window.innerHeight) * 2 - 1 - look[1]) * 0.06;
    }

    intro = Math.min(1, intro + delta / 2);
    thanks += (thanksTarget - thanks) * (reduced ? 1 : 1 - Math.exp(-delta * 2.5));

    const describe = (item, sharp) => ({
      shape: shapes[item.name],
      rect: rectOf(item.slot),
      wave: item.name === "pantalla" && !reduced ? 1 : 0,
      face: item.name === "retrato" ? 1 : 0,
      alpha: 1 - sharp,
    });

    // Al enviar el formulario, los puntos del saludo se transforman en "¡Gracias!"
    const saysThanks = thanks > 0.002 && (from.scene === "contacto" || (to.scene === "contacto" && mix > 0.95));
    const source = saysThanks ? describe(to, 0) : describe(from, fromSharp);
    const target = saysThanks ? { ...source, shape: shapes.gracias } : describe(to, toSharp);

    renderer.draw({
      from: source,
      to: target,
      mix: saysThanks ? thanks : mix,
      light: isLightInk(mix > 0.5 ? toPalette : fromPalette) ? 1 : 0,
      time: reduced ? 0 : now / 1000,
      intro,
      look,
      click: [click.x, click.y, reduced ? 100 : (now - click.time) / 1000],
      ink: fromPalette.ink,
      nextInk: toPalette.ink,
      edge,
    }, delta);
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

  const loadShapes = async () => {
    await document.fonts.load('900 100px "Archivo Variable"', "Hola{}¡");
    const add = (name, shape) => {
      if (!destroyed) shapes[name] = renderer.addShape(shape);
    };

    add("retrato", await portraitShape("/retrato.webp", count));
    add("pantalla", screenShape(count, window.innerWidth / window.innerHeight));
    root.classList.add("puntos-listos");
    last = performance.now();

    for (const name of Object.keys(ICONS)) add(name, drawnShape(ICONS[name], count));
    add("contacto", textShape("¿Hablamos?", count));
    add("gracias", textShape("¡Gracias!", count));

    const images = steps.filter((step) => step.image);
    await Promise.all(images.map(async (step) => add(step.name, await imageShape(step.image.src, count))));
  };

  measure();
  root.classList.toggle("sin-puntos", !renderer);
  if (renderer) loadShapes().catch(() => root.classList.add("sin-puntos"));
  frameId = requestAnimationFrame(update);

  window.addEventListener("resize", measure);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown);

  return {
    count,
    setThanks(value) { thanksTarget = value ? 1 : 0; },
    scrollOf(scene, index) {
      const step = steps.find((item) => item.scene === scene && item.index === index);
      return (step.start + step.end) / 2;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      renderer?.destroy();
    },
  };
}
