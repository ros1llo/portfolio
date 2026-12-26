function About({ about }) {
  return (
    <section id="sobre" className="scene about" data-scene="pantalla" data-figures="pantalla">
      <div className="scene-view">
        <div className="about-screen" data-dots></div>
      </div>

      <h2 className="about-title">{about.title}</h2>

      <div className="about-body">
        {about.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p>Trabajo con {about.tech}.</p>
      </div>
    </section>
  );
}

export default About;
