import { useEffect, useRef } from "react";

// Archivo es una fuente variable: cada letra puede ir de ancho 62 a 125.
// Las letras cercanas al ratón se ensanchan y las demás se estrechan, y el total no cambia.
const MIN = 62;
const MAX = 125;
const AVERAGE = 92;

function widthsAround(center, letters) {
  const weights = letters.map((_, i) => Math.exp(-(((i + 0.5) / letters.length - center) ** 2) / 0.022));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const extra = (AVERAGE - MIN) * letters.length;
  return weights.map((weight) => Math.min(MAX, MIN + (extra * (0.35 / letters.length + (0.65 * weight) / total))));
}

function StretchName({ words }) {
  const titleRef = useRef(null);

  useEffect(() => {
    const title = titleRef.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lines = [...title.querySelectorAll(".stretch-word")].map((word) => {
      const letters = [...word.children];
      return { letters, current: letters.map(() => AVERAGE) };
    });
    // En escritorio el nombre va en una línea: las dos palabras forman un solo grupo
    const isOneLine = window.matchMedia("(min-width: 800px)").matches;
    const groups = isOneLine
      ? [{ letters: lines.flatMap((line) => line.letters), current: lines.flatMap((line) => line.current) }]
      : lines;

    let pointer = null;
    let frame = null;
    let visible = true;

    const loop = (now) => {
      groups.forEach((group, groupIndex) => {
        const idle = 0.5 + 0.5 * Math.sin(now / 1900 + groupIndex * 1.6);
        const target = widthsAround(pointer ?? idle, group.letters);
        group.letters.forEach((letter, i) => {
          const next = group.current[i] + (target[i] - group.current[i]) * 0.09;
          if (Math.abs(next - group.current[i]) < 0.02) return;
          group.current[i] = next;
          letter.style.fontStretch = `${next.toFixed(1)}%`;
        });
      });
      frame = visible ? requestAnimationFrame(loop) : null;
    };

    const onMove = (event) => {
      if (event.pointerType === "mouse") pointer = event.clientX / window.innerWidth;
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && frame === null) frame = requestAnimationFrame(loop);
    });

    observer.observe(title);
    window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <h1 ref={titleRef} className="stretch">
      <span className="sr-only">{words.join(" ")}</span>
      {words.map((word) => (
        <span key={word} className="stretch-word" aria-hidden="true">
          {word.split("").map((letter, index) => (
            <span key={index}>{letter}</span>
          ))}
        </span>
      ))}
    </h1>
  );
}

export default StretchName;
