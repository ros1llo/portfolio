function Services({ services, active, onSelect }) {
  const figures = services.items.map((item) => item.id).join(" ");

  return (
    <section id="que-hago" className="scene services" data-scene="servicios" data-figures={figures} data-focus="0.5 0.36">
      <div className="scene-view">
        <h2 className="sr-only">{services.title}</h2>
        <div className="services-figure" data-dots></div>

        <ul className="services-list">
          {services.items.map((item, index) => (
            <li key={item.id} className={index === active ? "service is-active" : "service"}>
              <h3>
                <button type="button" onClick={() => onSelect(index)}>{item.title}</button>
              </h3>
              <div className="service-text"><p>{item.description}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default Services;
