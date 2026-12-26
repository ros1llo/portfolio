function About({ about, reading }) {
  return (
    <section id="sobre" className={reading ? "scene about is-reading" : "scene about"} data-scene="pixeles" data-parts="2">
      <div className="scene-view">
        <div className="stage about-stage" data-stage></div>
        <h2 className="about-title">{about.title}</h2>

        <div className="about-body">
          {about.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <p>Trabajo con {about.tech}.</p>
        </div>
      </div>
    </section>
  );
}

export default About;
