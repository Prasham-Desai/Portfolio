import { useRef } from 'react';
import Hero from '../components/Hero';
import Play from '../components/Play';
import About from '../components/About';
import Projects from '../components/Projects';
import Skills from '../components/Skills';
import Experience from '../components/Experience';
import Contact from '../components/Contact';
import { useReveals } from '../lib/motion';

const Home = () => {
  const ref = useRef(null);
  useReveals(ref);
  return (
    <div ref={ref}>
      <Hero />
      <Projects />
      <Play />
      <About />
      <Skills />
      <Experience />
      <Contact />
    </div>
  );
};

export default Home;
