function Project({ project }) {
  return (
    <section id={project.id} className={`scene project project-${project.side}`} data-scene={project.id}>
      <div className="scene-view">
        <a href={project.url} target="_blank" rel="noreferrer" className="stage project-stage" data-stage tabIndex="-1" aria-hidden="true">
          <img src={project.image} alt="" width="1440" height="960" loading="lazy" />
        </a>

        <div className="project-info">
          <h2 className="project-name">{project.name}</h2>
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
