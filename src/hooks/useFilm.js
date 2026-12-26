import { useEffect, useRef, useState } from "react";
import { createEngine } from "../film/engine";

// Conecta React con la película: React pinta el HTML y el motor lee sus huecos
function useFilm(data, theme) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const themeRef = useRef(theme);
  const [step, setStep] = useState({ scene: "portada", index: 0 });

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    // Un canvas nuevo cada vez: uno cuyo contexto WebGL se ha cerrado no se puede reutilizar
    const canvas = document.createElement("canvas");
    canvasRef.current.append(canvas);
    const engine = createEngine(canvas, {
      name: data.name,
      projects: data.projects,
      services: data.services.items.map((item) => item.id),
      onStep: setStep,
      getTheme: () => themeRef.current,
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      canvas.remove();
    };
  }, [data]);

  return { canvasRef, engineRef, step };
}

export default useFilm;
