function PrivacyPolicy({ privacy, dialogRef }) {
  const close = () => dialogRef.current?.close();

  // El clic en el fondo oscuro llega al propio <dialog>; el del contenido, a sus hijos
  const handleClick = (event) => {
    if (event.target === dialogRef.current) close();
  };

  return (
    <dialog ref={dialogRef} className="privacy-dialog" aria-labelledby="privacy-title" onClick={handleClick} data-lenis-prevent>
      <div>
        <h2 id="privacy-title">{privacy.title}</h2>
        {privacy.sections.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            <p>{section.text}</p>
          </section>
        ))}
        <button type="button" className="btn btn--primario" onClick={close}>Cerrar</button>
      </div>
    </dialog>
  );
}

export default PrivacyPolicy;
