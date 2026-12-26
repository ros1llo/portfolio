import { useEffect, useRef, useState } from "react";
import createDesk from "../mesa/desk";

// Une el inicio con el vídeo del escritorio
function useDesk() {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const frameRef = useRef(null);
  const screenRef = useRef(null);
  const [stage, setStage] = useState("loose");

  useEffect(() => createDesk({
    canvas: canvasRef.current,
    section: sectionRef.current,
    frame: frameRef.current,
    screen: screenRef.current,
    onStage: setStage,
  }), []);

  return { sectionRef, canvasRef, frameRef, screenRef, stage };
}

export default useDesk;
