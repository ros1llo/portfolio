import { useEffect, useRef, useState } from "react";
import ThemeToggle from "./ThemeToggle";

function Navbar({ name, links, theme, onToggleTheme }) {
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      // Escondida al bajar, visible al subir
      if (Math.abs(y - lastScrollY.current) < 4) return;
      setHidden(y > lastScrollY.current && y > 120);
      lastScrollY.current = y;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav className={hidden ? "navbar is-hidden" : "navbar"} aria-label="Principal" onFocus={() => setHidden(false)}>
      <a href="#inicio" className="navbar-name">{name.join(" ")}</a>

      <ul className="navbar-links">
        {links.map((link) => (
          <li key={link.id}><a href={`#${link.id}`}>{link.label}</a></li>
        ))}
      </ul>

      <ThemeToggle theme={theme} onToggle={onToggleTheme} />
    </nav>
  );
}

export default Navbar;
