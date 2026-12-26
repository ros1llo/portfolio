import { useState, useEffect } from "react";

// La web empieza con el estudio a oscuras; "claro" es encender las luces
function getInitialTheme() {
  try {
    return localStorage.getItem("luces") === "encendidas" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function useTheme() {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("luces", theme === "light" ? "encendidas" : "apagadas");
    } catch {
      // si no se puede guardar, el tema funciona igual en esta visita
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  };

  return { theme, toggleTheme };
}

export default useTheme;