import useTable from "../hooks/useTable";

// El escritorio de Álvaro: la cámara sube hasta verlo desde arriba y entonces cuenta quién es
function Hero({ name, hero, about }) {
  const { sectionRef, canvasRef, filmRef, frameRef, stage } = useTable("inicio");

  return (
    <section ref={sectionRef} id="inicio" className="table table-inicio" data-stage={stage}>
      <div className="table-view">
        <canvas ref={filmRef} className="table-canvas" aria-hidden="true"></canvas>
        <h1 className="table-word hero-name">
          {name.map((word) => <span key={word}>{word} </span>)}
        </h1>
        <canvas ref={canvasRef} className="table-canvas" aria-hidden="true"></canvas>

        <div className="hero-foot">
          <p className="hero-intro">{hero.intro}</p>
          <a href="#contacto" className="button">{hero.status}</a>
        </div>

        <div ref={frameRef} className="about-frame"></div>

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
