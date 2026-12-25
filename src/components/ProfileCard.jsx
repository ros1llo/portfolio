import { useEffect, useRef } from "react";
import "./ProfileCard.css";

// Versión reducida del ProfileCard de React Bits (reactbits.dev),
// con los colores del portfolio y sin librerías.
function ProfileCard({ name, card }) {
  const cardRef = useRef(null);

  useEffect(() => {
    const element = cardRef.current;
    const canTilt = window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches;
    if (!element || !canTilt) return;

    // Posición del ratón dentro de la tarjeta, de 0 a 1 (0.5 = centro)
    const target = { x: 0.5, y: 0.5 };
    const current = { x: 0.5, y: 0.5 };
    let frame = null;

    const loop = () => {
      current.x += (target.x - current.x) * 0.12;
      current.y += (target.y - current.y) * 0.12;
      element.style.setProperty("--x", current.x.toFixed(4));
      element.style.setProperty("--y", current.y.toFixed(4));

      // El bucle se para solo cuando la tarjeta llega a su sitio
      const distance = Math.hypot(target.x - current.x, target.y - current.y);
      frame = distance > 0.001 ? requestAnimationFrame(loop) : null;
    };

    const moveTo = (x, y) => {
      target.x = x;
      target.y = y;
      if (frame === null) frame = requestAnimationFrame(loop);
    };

    const onMove = (event) => {
      const rect = element.getBoundingClientRect();
      moveTo((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    };

    const onLeave = () => moveTo(0.5, 0.5);

    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);

    return () => {
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={cardRef} className="card">
      <div className="card-glow" aria-hidden="true"></div>

      <div className="card-body">
        <img className="card-photo" src={card.photo} alt={card.photoAlt} width="1000" height="1220" fetchPriority="high" />
        <div className="card-holo" aria-hidden="true"></div>
        <div className="card-glare" aria-hidden="true"></div>

        <div className="card-head">
          <p className="card-name">{name}</p>
          <p className="card-role">{card.role}</p>
        </div>

        <div className="card-info">
          <div>
            <p className="card-handle">@{card.handle}</p>
            <p className="card-status">{card.status}</p>
          </div>
          <a href="#contacto" className="card-cta">{card.cta}</a>
        </div>
      </div>
    </div>
  );
}

export default ProfileCard;
