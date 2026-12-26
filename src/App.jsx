import { useState } from "react";
import data from "./data/portfolio.json";
import useTheme from "./hooks/useTheme";
import useLenis from "./hooks/useLenis";
import useDots from "./hooks/useDots";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import About from "./components/About";
import Project from "./components/Project";
import Services from "./components/Services";
import Contact from "./components/Contact";

function App() {
  const { theme, toggleTheme } = useTheme();
  const { canvasRef, engineRef, step } = useDots(theme);
  const [sent, setSent] = useState(false);
  const lenisRef = useLenis();

  const goToService = (index) => {
    const top = engineRef.current.scrollOf("servicios", index);
    if (lenisRef.current) lenisRef.current.scrollTo(top);
    else window.scrollTo(0, top);
  };

  const handleSent = (value) => {
    setSent(value);
    engineRef.current.setThanks(value);
  };

  return (
    <>
      <a href="#proyectos" className="skip-link">Saltar a los proyectos</a>
      <div ref={canvasRef} className="dots" aria-hidden="true"></div>

      <Navbar name={data.name} links={data.nav} theme={theme} onToggleTheme={toggleTheme} />

      <main>
        <Hero name={data.name} hero={data.hero} />
        <About about={data.about} reading={step.scene === "pantalla" && step.index === 1} />

        <div id="proyectos">
          {data.projects.map((project) => (
            <Project key={project.id} project={project} />
          ))}
        </div>

        <Services services={data.services} active={step.scene === "servicios" ? step.index : -1} onSelect={goToService} />
        <Contact contact={data.contact} social={data.social} footer={data.footer} sent={sent} onSent={handleSent} />
      </main>
    </>
  );
}

export default App;
