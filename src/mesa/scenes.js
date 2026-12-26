// Cómo está cada mesa antes de ordenarse. Por objeto:
// x, y: centro en la pantalla (0 a 1) · turn: giro en radianes · size: tamaño respecto al final
// lift: altura sobre la mesa (alarga la sombra)
const spread = (from, to, random) => from + (to - from) * random();

const scenes = {
  inicio: {
    seed: 5,
    place(id, random, narrow) {
      const wide = {
        portatil: { x: 0.88, y: 0.92, turn: -0.28, size: 1.15, lift: 1 },
        cascos: { x: 0.94, y: 0.47, turn: 0.6, size: 1.05, lift: 1 },
        libreta: { x: 0.66, y: 0.02, turn: 0.3, size: 0.95, lift: 0.6 },
        foto: { x: 0.795, y: 0.32, turn: 0.13, size: 1.45, lift: 0.4 },
        raton: { x: 0.635, y: 0.88, turn: 0.45, size: 1.05, lift: 1 },
        lapiz: { x: 0.34, y: 0.12, turn: -0.22, size: 1.1, lift: 0.4 },
        cafe: { x: 0.945, y: 0.16, turn: 0.6, size: 1, lift: 1.1 },
        llaves: { x: 0.55, y: 0.19, turn: -0.6, size: 1, lift: 0.5 },
        movil: { x: 0.3, y: 1.02, turn: 1.25, size: 1, lift: 0.5 },
        cable: { x: 0.015, y: 0.2, turn: 0.8, size: 1, lift: 0.6 },
        regla: { x: 0.725, y: 0.64, turn: -1.1, size: 0.95, lift: 0.3 },
        marca: { x: 0.45, y: 0.47, turn: 0.3, size: 1, lift: 1.2 },
        zapatilla: { x: 0.47, y: 0.89, turn: -0.3, size: 0.95, lift: 1.1 },
      };
      const tall = {
        portatil: { x: 0.92, y: 0.68, turn: -0.35, size: 1.05, lift: 1 },
        cascos: { x: 0.08, y: 0.15, turn: -0.5, size: 1, lift: 1 },
        libreta: { x: 0.94, y: 0.14, turn: 0.35, size: 0.9, lift: 0.6 },
        foto: { x: 0.56, y: 0.19, turn: -0.14, size: 1.25, lift: 0.4 },
        cafe: { x: 0.05, y: 0.62, turn: 0.6, size: 1, lift: 1.1 },
        zapatilla: { x: 0.4, y: 0.69, turn: -0.35, size: 0.85, lift: 1.1 },
      };
      if (!narrow) return wide[id];
      return tall[id] ?? { ...wide[id], y: 1.12 };
    },
  },

  monalisa: {
    seed: 7,
    place(id, random, narrow) {
      const main = {
        sarten: { x: 0.1, y: 0.94, turn: -0.8, size: 1.2, lift: 1 },
        olla: { x: 0.9, y: 0.94, turn: -0.16, size: 1.1, lift: 1 },
        tomates: { x: 0.77, y: 0.22, turn: 0.75, size: 1.12, lift: 1 },
        albahaca: { x: 0.27, y: 0.18, turn: -0.7, size: 1.45, lift: 0.8 },
        ajo: { x: 0.56, y: 0.2, turn: 0.5, size: 1.45, lift: 1 },
      };
      const mainNarrow = {
        sarten: { x: 0.02, y: 0.9, turn: -0.8, size: 1.05, lift: 1 },
        olla: { x: 0.98, y: 0.74, turn: -0.2, size: 0.95, lift: 1 },
        tomates: { x: 0.8, y: 0.27, turn: 0.75, size: 1.1, lift: 1 },
        albahaca: { x: 0.17, y: 0.2, turn: -0.7, size: 1.45, lift: 0.8 },
        ajo: { x: 0.5, y: 0.13, turn: 0.5, size: 1.4, lift: 1 },
      };
      if (main[id]) return narrow ? mainNarrow[id] : main[id];
      if (id.startsWith("pasta")) {
        return { x: spread(0.45, 0.63, random), y: spread(0.66, 0.89, random), turn: spread(-0.7, 1.2, random), size: 1.05, lift: 0.35 };
      }
      if (id.startsWith("sal")) {
        return { x: spread(0.34, 0.54, random), y: spread(0.09, 0.34, random), turn: spread(0, 6, random), size: 1.6, lift: 0.3 };
      }
      return { x: spread(0.88, 0.99, random), y: spread(0.32, 0.62, random), turn: spread(0, 6, random), size: 1.8, lift: 0.3 };
    },
  },

  comodin: {
    seed: 11,
    place(id, random, narrow) {
      // Las letras del rótulo hacen de título: se leen aunque estén tiradas por la mesa
      const row = narrow
        ? { letra2: [0.23, 0.3], letra1: [0.62, 0.27], letra4: [0.24, 0.5], letra3: [0.75, 0.5], letra5: [0.2, 0.72], letra6: [0.5, 0.72], letra7: [0.77, 0.72] }
        : { letra2: [0.1, 0.55], letra1: [0.25, 0.47], letra4: [0.4, 0.57], letra3: [0.555, 0.5], letra5: [0.7, 0.58], letra6: [0.795, 0.5], letra7: [0.89, 0.57] };
      const turns = { letra1: 0.16, letra2: -0.2, letra3: -0.1, letra4: 0.09, letra5: 0.13, letra6: -0.17, letra7: 0.11 };
      if (row[id]) return { x: row[id][0], y: row[id][1], turn: turns[id], size: narrow ? 1.75 : 2.15, lift: 1 };
      if (id === "carta") return { x: 0.5, y: 1.75, turn: 0.14, size: 1, lift: 0.7 };
      if (id.startsWith("arco")) return { x: 0.62, y: 0.19, turn: -0.35, size: 2.15, lift: 0.7 };
      const main = {
        bar1: { x: 0.76, y: 0.29, turn: -0.2, size: 1.7, lift: 0.8 },
        bar2: { x: 0.81, y: 0.26, turn: 0.1, size: 1.7, lift: 0.8 },
        bar3: { x: 0.865, y: 0.3, turn: 0.25, size: 1.7, lift: 0.8 },
        abanico: { x: 0.92, y: 0.1, turn: 0.35, size: 1, lift: 1 },
        pluma: { x: 0.12, y: 0.94, turn: 0.5, size: 1, lift: 0.7 },
        bola: { x: 0.52, y: 0.95, turn: 0.3, size: 0.95, lift: 1.4 },
        tacon: { x: 0.9, y: 0.88, turn: -0.3, size: 0.95, lift: 1 },
        clavel: { x: 0.36, y: 0.2, turn: 0.4, size: 0.8, lift: 1 },
        collar: { x: 0.7, y: 0.86, turn: 0.9, size: 0.85, lift: 0.6 },
        micro: { x: 0.09, y: 0.21, turn: -0.35, size: 0.95, lift: 1 },
        castanuelas: { x: 0.35, y: 0.87, turn: -0.25, size: 0.75, lift: 1 },
        pintalabios: { x: 0.24, y: 0.15, turn: 0.5, size: 1, lift: 0.8 },
        tapon: { x: 0.29, y: 0.28, turn: 1.1, size: 1, lift: 0.8 },
        pestana1: { x: 0.49, y: 0.13, turn: -0.15, size: 1, lift: 0.4 },
        pestana2: { x: 0.6, y: 0.33, turn: 0.4, size: 1, lift: 0.4 },
      };
      const mainNarrow = {
        bar1: { x: 0.77, y: 0.375 },
        bar2: { x: 0.84, y: 0.36 },
        bar3: { x: 0.92, y: 0.38 },
        clavel: { x: 0.46, y: 0.17 },
        pestana1: { x: 0.62, y: 0.09 },
        pestana2: { x: 0.52, y: 0.6 },
        pintalabios: { x: 0.33, y: 0.09 },
        tapon: { x: 0.9, y: 0.62 },
        collar: { x: 0.72, y: 0.86 },
      };
      if (narrow) Object.assign(main[id], mainNarrow[id]);
      const stays = ["abanico", "pluma", "bola", "tacon", "clavel"].includes(id);
      return { ...main[id], stays };
    },
  },

  seggno: {
    seed: 23,
    place(id, random, narrow) {
      if (id === "rotulo") return { x: 0.5, y: 0.45, turn: -0.05, size: 1.25, lift: 1.3, front: true };
      if (id.startsWith("lama")) return { x: spread(0.3, 0.72, random), y: spread(0.6, 0.98, random), turn: spread(-0.75, 0.75, random), size: 0.95, lift: 0.5 };
      if (id.startsWith("palabra")) {
        const index = Number(id.slice(-1));
        if (narrow) {
          const spots = [[0.3, 0.17], [0.7, 0.13], [0.36, 0.27], [0.74, 0.22], [0.66, 0.33]];
          return { x: spots[index - 1][0], y: spots[index - 1][1], turn: spread(-0.2, 0.2, random), size: 0.95, lift: 0.8 };
        }
        return { x: 0.12 + index * 0.15, y: spread(0.1, 0.27, random), turn: spread(-0.3, 0.3, random), size: 0.95, lift: 0.8 };
      }
      const main = {
        muro1: { x: 0.05, y: 0.35, turn: 0.25, size: 0.85, lift: 1 },
        muro2: { x: 0.96, y: 0.42, turn: -0.3, size: 0.85, lift: 1 },
        calle1: { x: 0.13, y: 0.83, turn: -0.5, size: 0.75, lift: 1 },
        calle2: { x: 0.9, y: 0.95, turn: 0.4, size: 0.75, lift: 1 },
        techo1: { x: 0.2, y: 0.02, turn: 0.1, size: 0.8, lift: 1 },
        techo2: { x: 0.55, y: 1.08, turn: -0.08, size: 0.8, lift: 1 },
        techo3: { x: 0.84, y: 0.02, turn: -0.12, size: 0.8, lift: 1 },
        boton: { x: 0.68, y: 0.29, turn: 0.2, size: 1.3, lift: 1 },
      };
      return main[id] ?? { x: spread(0.05, 0.95, random), y: 1.35, turn: spread(-0.5, 0.5, random), size: 0.85, lift: 0.8 };
    },
  },
};

export default scenes;
