import { useEffect, useRef, useState } from "react";
import createTable from "../mesa/table";

// Une una sección con su mesa: el lienzo, el hueco donde acaban los objetos y en qué momento va
function useTable(id, screen) {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const filmRef = useRef(null); // solo lo usa el inicio
  const frameRef = useRef(null);
  const [stage, setStage] = useState("loose");

  useEffect(() => createTable({
    canvas: canvasRef.current,
    filmCanvas: filmRef.current,
    section: sectionRef.current,
    frame: frameRef.current,
    id,
    screen,
    onStage: setStage,
  }), [id, screen]);

  // Al llegar con el teclado a un botón, la mesa se ordena sola
  const reveal = () => {
    // Se espera un fotograma: el navegador también mueve la página al dar el foco
    requestAnimationFrame(() => {
      const { top, height } = sectionRef.current.getBoundingClientRect();
      const distance = height - window.innerHeight;
      const inside = -top / distance;
      if (inside < 0.6 || inside > 1) window.scrollTo(0, window.scrollY + top + distance * 0.66);
    });
  };

  return { sectionRef, canvasRef, filmRef, frameRef, stage, reveal };
}

export default useTable;
