import { Link } from 'react-router-dom';
import campus from '../assets/campus.webp';
import gate from '../assets/gate.webp';
import logo from '../assets/logo.webp';
import logoLight from '../assets/logo-light.webp';
import Loop from './Loop';

export const UNIVERSITY = 'University of Infinite Loops';

export function Logo({ light }) {
  return <img className="logo" src={light ? logoLight : logo} width="400" height="268" alt={`${UNIVERSITY} logo`} />;
}

// Picture, night-blue shade and gold loop behind the log in and verify pages.
export default function Scene({ picture = 'campus', children, className = '' }) {
  return (
    <div className={`scene ${className}`}>
      <div className="scene-back" aria-hidden="true">
        <img className="scene-photo" src={picture === 'gate' ? gate : campus} width="1344" height="756" alt="" />
        <Loop />
      </div>
      <header className="scene-top"><Link to="/"><Logo light /><span>{UNIVERSITY}</span></Link></header>
      {children}
    </div>
  );
}
