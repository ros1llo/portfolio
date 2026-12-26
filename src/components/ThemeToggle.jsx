function ThemeToggle({ theme, onToggle }) {
  const label = theme === "dark" ? "Activar modo claro" : "Activar modo oscuro";

  return (
    <button type="button" className="theme-toggle" onClick={onToggle} aria-label={label} title={label}>
      <span aria-hidden="true"></span>
    </button>
  );
}

export default ThemeToggle;
