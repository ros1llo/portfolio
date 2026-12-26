function Services({ services }) {
  return (
    <section id="que-hago" className="services">
      <h2 className="services-title">{services.title}</h2>

      <ul className="services-list">
        {services.items.map((item) => (
          <li key={item.id} className="service">
            <img src={item.image} alt="" width={item.width} height={item.height} loading="lazy" />
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default Services;
