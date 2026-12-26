import StretchName from "./StretchName";

function Hero({ name, hero }) {
  return (
    <section id="inicio" className="scene hero" data-scene="retrato" data-figures="retrato">
      <div className="scene-view">
        <div className="hero-portrait" data-dots>
          <noscript><img src={hero.photo} alt={hero.photoAlt} /></noscript>
        </div>

        <div className="hero-side">
          <p className="hero-intro">{hero.intro}</p>
          <a href="#contacto" className="button">{hero.status}</a>
        </div>

        <p className="hero-hint" aria-hidden="true">
          <span className="only-mouse">{hero.hintMouse}</span>
          <span className="only-touch">{hero.hintTouch}</span>
        </p>

        <StretchName words={name} />
      </div>
    </section>
  );
}

export default Hero;
