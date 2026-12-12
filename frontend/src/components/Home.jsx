import { useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { homeFor, useAuth } from '../auth';
import campus from '../assets/campus.webp';
import Art, { Avatar } from './Art';
import { tiltEvents } from './Door';
import { Logo, UNIVERSITY } from './Scene';

// The entrance plays once after a log in. Coming back to the portal shows
// everything at once, so it never makes anybody wait.
let welcomed = null;

// Top half of a portal home: who you are and the one thing to do next.
// Bottom half: a box for every section.
export default function Home({ facts, next, boxes, children }) {
  const { user, logout } = useAuth();
  const firstName = user.name.replace(/^(Dr|Prof)\.?\s+/, '').split(' ')[0];
  const scope = useRef(null);
  useGSAP(() => {
    if (welcomed === user._id) return;
    welcomed = user._id;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from('.greeting span', { autoAlpha: 0, y: 50, rotationX: -80, duration: 0.7, stagger: 0.1 })
        .from('.portrait', { rotationY: 70, autoAlpha: 0, duration: 0.7 }, 0)
        .from('.box', { autoAlpha: 0, y: 50, rotationX: -45, duration: 0.5, stagger: 0.04, clearProps: 'all' }, 0.1);
    });
  }, { scope });

  return (
    <div ref={scope}>
      <header className="hero marble">
        <img className="hero-photo" src={campus} width="1344" height="756" alt="" />
        <div className="hero-top">
          <Link className="brand" to={homeFor(user)}><Logo light /><span>{UNIVERSITY}</span></Link>
          <button type="button" className="button" data-variant="ghost" onClick={logout}>Log out</button>
        </div>
        <div className="hero-body">
          <div className="portrait frame"><Avatar student={user.role === 'student'} /></div>
          <div>
            <h1 className="greeting"><span>Hey,</span> <span>{firstName}</span></h1>
            <dl className="hero-facts">
              {facts.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
            </dl>
          </div>
        </div>
        {next && (
          <div className="next">
            <span className="next-dots" role="img" aria-label={`${next.done} of ${next.total} steps done`}>
              {Array.from({ length: next.total }, (_, i) => <i key={i} data-on={i < next.done || undefined} />)}
            </span>
            <p><strong>{next.title}</strong> {next.text}</p>
            {next.to && <Link className="button" data-variant="gold" to={next.to}>{next.action}</Link>}
          </div>
        )}
      </header>
      <nav className="boxes" aria-label="Sections">
        {boxes.map((b) => (
          <Link key={b.to} to={b.to} className="box" data-next={b.to === next?.to || undefined} {...tiltEvents}>
            <span className="box-art marble"><Art name={b.art} />{b.badge}</span>
            <span className="box-text">
              <strong>{b.title}</strong>
              <span>{b.info}</span>
            </span>
          </Link>
        ))}
      </nav>
      {children && <div className="home-more">{children}</div>}
    </div>
  );
}
