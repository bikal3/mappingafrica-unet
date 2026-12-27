import { useState } from "react";
import { Hero, Problem, Data } from "./components/Intro";
import Architecture from "./components/Architecture";
import Results from "./components/Results";
import Compare from "./components/Compare";

const LINKS = [["data", "Data"], ["architecture", "Architecture"], ["results", "Results"], ["compare", "Compare"], ["about", "About"]];

function Nav() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);
  const next = theme === "dark" ? "light" : "dark";
  const toggle = () => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage can be blocked (private window); the switch still works for this visit.
    }
    setTheme(next);
  };
  return (
    <nav aria-label="Page" className="fixed inset-x-0 top-0 z-50 border-b border-line bg-paper">
      <div className="wrap flex h-14 items-center justify-between gap-4 text-base sm:text-lg">
        <a href="#top" className="plain hidden font-serif text-xl md:block">Field Mapping, Zambia</a>
        <div className="flex flex-1 items-center justify-between gap-3 sm:gap-6 md:flex-none">
          {LINKS.map(([id, label]) => <a key={id} href={`#${id}`} className="plain hover:underline">{label}</a>)}
          <button type="button" onClick={toggle} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`} className="p-1">
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor" /></svg>
          </button>
        </div>
      </div>
    </nav>
  );
}

function About() {
  return (
    <footer id="about" className="py-16 text-[#e7ede0] sm:py-20" style={{ background: "rgb(var(--footer))" }}>
      <div className="wrap grid gap-12 md:grid-cols-2">
        <div>
          <h2>About</h2>
          <p className="mt-5 max-w-[32rem]">
            Built by Bikal Shrestha. The notebook, the evaluation scripts and this page are{" "}
            <a href="https://github.com/bikal3/mappingafrica-unet">on GitHub</a>.
          </p>
        </div>
        <div>
          <h3>Data</h3>
          <p className="mt-4 max-w-[32rem]">
            <a href="https://github.com/agroimpacts/ftw-mappingafrica-integration">MappingAfrica</a>, versions 1.3.0 and
            2.0.0: satellite tiles from 2017 to 2023 with labelled crop fields, using the Fields of The World classes.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <Hero />
      <main>
        <Problem />
        <Data />
        <Architecture />
        <Results />
        <Compare />
      </main>
      <About />
    </>
  );
}
