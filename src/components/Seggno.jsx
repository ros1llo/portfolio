import { useEffect, useRef } from "react";
import "./Seggno.css";

function Seggno({ seggno }) {
  const sectionRef = useRef(null);
  const panelRef = useRef(null);

  // Progreso de entrada (0 → 1): el panel crece y las letras suben con el scroll
  useEffect(() => {
    let frame = null;

    const update = () => {
      frame = null;
      const section = sectionRef.current;
      if (!section) return;

      const start = window.innerHeight;
      const end = window.innerHeight * 0.15;
      const top = section.getBoundingClientRect().top;
      const p = Math.min(1, Math.max(0, (start - top) / (start - end)));
      section.style.setProperty("--p", p.toFixed(3));
    };

    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  // La luz del fondo sigue al ratón
  const handleMouseMove = (event) => {
    const rect = panelRef.current.getBoundingClientRect();
    panelRef.current.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    panelRef.current.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };

  return (
    <section id="seggno" ref={sectionRef} className="seggno">
      <div ref={panelRef} className="seggno-panel" onMouseMove={handleMouseMove}>
        <p className="seccion-label seggno-label">{seggno.label}</p>

        <h2 className="seggno-wordmark">
          <span className="sr-only">{seggno.wordmark}</span>
          <span aria-hidden="true" className="seggno-letters">
            {seggno.wordmark.split("").map((letter, index) => (
              <span key={index} className="seggno-letter" style={{ "--i": index }}>{letter}</span>
            ))}
          </span>
        </h2>

        <div className="seggno-grid">
          <div>
            <p className="seggno-title">{seggno.title}</p>
            <p className="seggno-text">{seggno.text}</p>
            <a href={seggno.url} target="_blank" rel="noreferrer" className="btn seggno-cta">{seggno.cta}</a>
          </div>

          <div>
            <ul className="seggno-services">
              {seggno.services.map((service) => (
                <li key={service}>{service}</li>
              ))}
            </ul>
            <p className="seggno-clients">
              <span>{seggno.clientsLabel}</span> {seggno.clients.join(" · ")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Seggno;
