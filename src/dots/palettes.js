// Fondo y tinta de cada escena, en cada tema
const ACID = [200, 255, 0];
const BLACK = [11, 11, 11];
const WHITE = [246, 246, 243];

const same = (background, ink) => ({ light: { background, ink }, dark: { background, ink } });
const flip = (background, ink) => ({
  light: { background, ink },
  dark: { background: ink, ink: background },
});

export const PALETTES = {
  retrato: flip(ACID, BLACK),
  pantalla: same(BLACK, WHITE),
  monalisa: same([11, 74, 84], [255, 244, 222]),
  comodin: same([240, 50, 135], BLACK),
  seggno: same([13, 13, 13], [0, 255, 166]),
  servicios: flip(WHITE, BLACK),
  contacto: flip(ACID, BLACK),
};

const luminance = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
export const isLightInk = ({ background, ink }) => luminance(ink) > luminance(background);

export const mixColors = (a, b, t) => a.map((channel, i) => channel + (b[i] - channel) * t);
export const toCss = (color) => `rgb(${color.map(Math.round).join(" ")})`;
