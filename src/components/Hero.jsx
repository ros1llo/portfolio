function Hero({ name, hero }) {
  return (
    <section id="inicio" className="scene hero" data-scene="portada">
      <div className="scene-view">
        <h1 className="hero-name">{name.join(" ")}</h1>
        <div className="stage hero-stage" data-stage>
          <img src={hero.photo} alt="" width="326" height="398" />
        </div>

        <div className="hero-foot">
          <p className="hero-intro">{hero.intro}</p>
          <a href="#contacto" className="button">{hero.status}</a>
        </div>
      </div>
    </section>
  );
}

export default Hero;
