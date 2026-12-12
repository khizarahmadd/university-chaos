import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import Art from './Art';

// Turns an element towards the pointer. The angles are CSS variables, so the
// stylesheet decides how deep each layer inside the element lies.
export const tiltEvents = {
  onPointerMove(e) {
    if (e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - 0.5) * 16}deg`);
    e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - box.top) / box.height) * 12}deg`);
  },
  onPointerLeave(e) {
    e.currentTarget.style.removeProperty('--ry');
    e.currentTarget.style.removeProperty('--rx');
  },
};

// A marble gate panel that swings open on its hinge before the page changes.
export default function Door({ to, art, title, children }) {
  const navigate = useNavigate();
  const panel = useRef(null);

  function open(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // opens a new tab as usual
    e.preventDefault();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigate(to);
    else gsap.to(panel.current, { rotationY: -78, duration: 0.5, ease: 'power2.in', onComplete: () => navigate(to) });
  }

  return (
    <a className="door" href={to} onClick={open} {...tiltEvents}>
      <span className="door-light" />
      <span className="door-panel" ref={panel}>
        <span className="door-face frame">
          <Art name={art} />
          <span className="door-text">
            <strong>{title}</strong>
            <span>{children}</span>
          </span>
        </span>
      </span>
    </a>
  );
}
