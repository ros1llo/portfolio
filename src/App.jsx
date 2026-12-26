import { useState } from "react";
import data from "./data/portfolio.json";
import useTheme from "./hooks/useTheme";
import useLenis from "./hooks/useLenis";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Project from "./components/Project";
import Services from "./components/Services";
import Contact from "./components/Contact";

function App() {
  const { theme, toggleTheme } = useTheme();
  const [sent, setSent] = useState(false);
  useLenis();

  return (
    <>
      <a href="#proyectos" className="skip-link">Saltar a los proyectos</a>
      <Navbar name={data.name} links={data.nav} theme={theme} onToggleTheme={toggleTheme} />

      <main>
        <Hero name={data.name} hero={data.hero} about={data.about} />

        <div id="proyectos">
          {data.projects.map((project) => (
            <Project key={project.id} project={project} />
          ))}
        </div>

        <Services services={data.services} />
        <Contact contact={data.contact} social={data.social} footer={data.footer} sent={sent} onSent={setSent} />
      </main>

      <div className="dark-room" aria-hidden="true"></div>
    </>
  );
}

export default App;
