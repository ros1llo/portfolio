import useTable from "../hooks/useTable";

function Project({ project }) {
  const { sectionRef, canvasRef, frameRef, stage, reveal } = useTable(project.id, project.screen);

  return (
    <section ref={sectionRef} id={project.id} className={`table project table-${project.id}`} data-stage={stage}>
      <div className="table-view">
        {project.word && <p className="table-word" aria-hidden="true">{project.word}</p>}
        <canvas ref={canvasRef} className="table-canvas" aria-hidden="true"></canvas>

        <a ref={frameRef} href={project.url} target="_blank" rel="noreferrer" className="project-frame" tabIndex="-1" aria-hidden="true">
          {stage === "fallback" && <img src={project.image} alt="" width="1440" height="960" />}
        </a>

        <div className="table-text project-info" onFocus={reveal}>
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
