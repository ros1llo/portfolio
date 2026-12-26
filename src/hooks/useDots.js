import { useEffect, useRef, useState } from "react";
import { createEngine } from "../dots/engine";

// Conecta React con el motor de puntos: React pinta el HTML y el motor lee sus huecos
function useDots(theme) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const themeRef = useRef(theme);
  const [step, setStep] = useState({ scene: "retrato", index: 0 });

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    // Un canvas nuevo cada vez: uno cuyo contexto WebGL se ha cerrado no se puede reutilizar
    const canvas = document.createElement("canvas");
    canvasRef.current.append(canvas);
    const engine = createEngine(canvas, { onStep: setStep, getTheme: () => themeRef.current });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      canvas.remove();
    };
  }, []);

  return { canvasRef, engineRef, step };
}

export default useDots;
