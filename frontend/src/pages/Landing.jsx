import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useTitle } from '../hooks';
import campus from '../assets/campus.webp';
import gate from '../assets/gate.webp';
import Door from '../components/Door';
import Loop from '../components/Loop';
import { Logo } from '../components/Scene';

const SEEN = 'uil-entered';

export default function Landing() {
  useTitle('Welcome');
  const scope = useRef(null);
  // The walk through the gate plays once per visit, not on every return.
  const [entering, setEntering] = useState(() => !sessionStorage.getItem(SEEN)
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const start = entering ? 0.5 : 0;
      const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
      if (entering) {
        timeline
          .to('.landing-gate', { scale: 4.6, duration: 1.3, ease: 'power2.in' }, 0.1)
          .to('.landing-gate', { autoAlpha: 0, duration: 0.4, ease: 'none', onComplete: () => { sessionStorage.setItem(SEEN, '1'); setEntering(false); } }, 1);
      }
      timeline
        .from('.landing-photo', { scale: 1.12, duration: 1.8 }, start)
        .from('.landing-copy > *', { autoAlpha: 0, y: 26, duration: 0.7, stagger: 0.08 }, start + (entering ? 0.5 : 0))
        .from('.door-panel', { autoAlpha: 0, rotationY: -85, duration: 0.8, stagger: 0.09, clearProps: 'all' }, '<0.1');
    });
  }, { scope });

  return (
    <main className="landing" ref={scope}>
      <div className="landing-view" aria-hidden="true">
        <img className="landing-photo" src={campus} width="1344" height="756" alt="" />
        <Loop />
      </div>
      <div className="landing-copy">
        <Logo light />
        <h1><span>University of</span> <span>Infinite Loops</span></h1>
        <p>Great minds work in loops: learn, build, question, begin again. Here the most curious students meet teachers who never stop at the first answer, on a campus that stays with them for life.</p>
      </div>
      <nav className="landing-doors" aria-label="Choose where to go">
        <Door to="/login/student" art="cap" title="I am a student">Pay your fee, choose courses, take exams and see results.</Door>
        <Door to="/login/admin" art="columns" title="I am an admin">Manage courses, challans, exams and results. Teachers too.</Door>
        <Door to="/verify" art="verify" title="Verify a fee">Check if a fee challan is genuine. No account needed.</Door>
      </nav>
      {entering && <img className="landing-gate" src={gate} width="1344" height="756" alt="" />}
    </main>
  );
}
