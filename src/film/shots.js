// Un plano por sección. Ángulos en radianes; la placa mide unas 3 unidades de ancho.
//   size      medio ancho y medio alto de la placa
//   yaw       giro de la placa        elevation  altura de la cámara
//   fill      cuánto ocupa la placa respecto a su hueco (data-stage)
//   target    punto de la placa al que se mira
//   macro     1 = tan cerca que se ven los píxeles
//   drift     cuánto gira mientras la sección está en pantalla
export const SHOTS = {
  portada: { size: [2.1, 1.05], small: [1, 1.25], yaw: -0.3, elevation: 0.05, fill: 0.98, drift: 0.12 },
  pixeles: { size: [2.1, 1.05], small: [1, 1.25], yaw: 0.82, elevation: 0.16, fill: 13, target: [-0.12, 0.12, 0], macro: 1, drift: -0.12 },
  monalisa: { size: [1.5, 1], yaw: -0.44, elevation: 0.1, fill: 1.1, drift: 0.2 },
  comodin: { size: [1.5, 1], yaw: 0.42, elevation: 0.22, fill: 1.1, drift: -0.2 },
  seggno: { size: [1.5, 1], yaw: -0.4, elevation: 0.04, fill: 1.1, drift: 0.2 },
  servicios: { size: [1.5, 1], yaw: -0.86, elevation: 0.24, fill: 0.96, explode: 1, drift: 0.2 },
  contacto: { size: [2.6, 0.6], yaw: 0.16, elevation: 0.08, fill: 0.96, drift: 0 },
};
