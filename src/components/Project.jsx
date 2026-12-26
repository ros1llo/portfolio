function Project({ project }) {
  return (
    <section id={project.id} className="scene project" data-scene={project.id} data-figures={project.id}>
      <div className="scene-view">
        <h2 className="project-name">{project.name}</h2>

        <a href={project.url} target="_blank" rel="noreferrer" className="project-figure" data-dots tabIndex="-1" aria-hidden="true">
          <img src={project.image} alt="" width="1440" height="960" />
        </a>

        <div className="project-info">
          <p className="project-kind">{project.kind}</p>
          <p>{project.description}</p>
          <ul className="project-facts">
            {project.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <a href={project.url} target="_blank" rel="noreferrer" className="button">{project.cta}</a>
        </div>
      </div>
    </section>
  );
}

export default Project;
