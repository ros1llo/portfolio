function ThemeToggle({ theme, onToggle }) {
  const label = theme === "dark" ? "Encender la luz" : "Apagar la luz";

  return (
    <button type="button" className="theme-toggle" onClick={onToggle} aria-label={label}>
      <span className="only-large">{label}</span>
      <span className="only-small">Luz</span>
    </button>
  );
}

export default ThemeToggle;
