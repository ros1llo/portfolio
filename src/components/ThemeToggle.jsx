function ThemeToggle({ theme, onToggle }) {
  const label = theme === "dark" ? "Encender las luces" : "Apagar las luces";

  return (
    <button type="button" className="theme-toggle" onClick={onToggle} aria-label={label}>
      <span className="only-large">{label}</span>
      <span className="only-small">Luces</span>
    </button>
  );
}

export default ThemeToggle;
