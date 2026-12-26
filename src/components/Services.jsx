function Services({ services, active, onSelect }) {
  return (
    <section id="que-hago" className="scene services" data-scene="servicios" data-parts={services.items.length}>
      <div className="scene-view">
        <h2 className="sr-only">{services.title}</h2>
        <div className="stage services-stage" data-stage></div>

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
