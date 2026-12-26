function About({ about, reading }) {
  return (
    <section id="sobre" className={reading ? "scene about is-reading" : "scene about"} data-scene="pantalla" data-figures="pantalla pantalla" data-focus="0.62 0.46">
      <div className="scene-view">
        <div className="about-screen" data-dots></div>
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
