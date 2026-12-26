import { useState, useEffect } from "react";

// Con la luz apagada, el ratón hace de linterna
function getInitialTheme() {
  try {
    return localStorage.getItem("luz") === "apagada" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function useTheme() {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    try {
      localStorage.setItem("luz", theme === "dark" ? "apagada" : "encendida");
    } catch {
      // si no se puede guardar, el tema funciona igual en esta visita
    }
    if (theme !== "dark") return;

    const moveTorch = (event) => {
      root.style.setProperty("--luz-x", `${event.clientX}px`);
      root.style.setProperty("--luz-y", `${event.clientY}px`);
    };
    window.addEventListener("pointermove", moveTorch, { passive: true });
    return () => window.removeEventListener("pointermove", moveTorch);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  };

  return { theme, toggleTheme };
}

export default useTheme;
