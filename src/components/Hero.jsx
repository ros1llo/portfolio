import useDesk from "../hooks/useDesk";

// El escritorio de Álvaro: la cámara sube hasta verlo desde arriba y entonces cuenta quién es
function Hero({ name, hero, about }) {
  const { sectionRef, canvasRef, frameRef, screenRef, stage } = useDesk();

  return (
    <section ref={sectionRef} id="inicio" className="table table-inicio" data-stage={stage}>
      <div className="table-view">
        <canvas ref={canvasRef} className="table-canvas" aria-hidden="true"></canvas>

        {/* Lo que se ve en el monitor */}
        <div ref={screenRef} className="hero-screen">
          <h1 className="hero-name">
            {name.map((word) => <span key={word}>{word} </span>)}
          </h1>
          <p className="hero-intro">{hero.intro}</p>
          <a href="#contacto" className="button">{hero.status}</a>
        </div>

        <div ref={frameRef} className="about-frame">
          <img src="/mesa/alvaro.webp" alt="Álvaro Rosillo" width="366" height="470" loading="lazy" />
        </div>

        <div className="table-text about">
          <h2 className="about-title">{about.title}</h2>
          {about.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <p>Trabajo con {about.tech}.</p>
        </div>
      </div>
    </section>
  );
}

export default Hero;
