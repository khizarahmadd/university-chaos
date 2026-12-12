import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { QRCodeSVG } from 'qrcode.react';
import { day, dateTime, rupees } from '../format';

gsap.registerPlugin(useGSAP);

// The rubber stamp: the one loud thing in this design. `animate` makes it land.
export function Stamp({ children, tone = 'ink', animate = false, delay = 0 }) {
  const ref = useRef(null);
  useGSAP(() => {
    if (!animate) return;
    const mm = gsap.matchMedia();
    mm.add({ motion: '(prefers-reduced-motion: no-preference)', calm: '(prefers-reduced-motion: reduce)' }, (context) => {
      if (context.conditions.calm) {
        gsap.from(ref.current, { autoAlpha: 0, duration: 0.3, delay });
        return;
      }
      gsap.timeline({ delay })
        .fromTo(ref.current, { autoAlpha: 0, scale: 2.1, rotation: -18 }, { autoAlpha: 1, scale: 0.96, rotation: -9, duration: 0.26, ease: 'power3.in' })
        .to(ref.current, { scale: 1, duration: 0.18, ease: 'power2.out' })
        .fromTo(ref.current.closest('.slip'), { y: 3, rotation: 0.35 }, { y: 0, rotation: 0, duration: 0.35, ease: 'power3.out' }, 0.26);
    });
  }, { dependencies: [animate, delay] });
  return <div ref={ref} className="stamp" data-tone={tone}>{children}</div>;
}

// The wobble that makes the stamp look printed. Rendered once in App.
export const InkFilter = () => (
  <svg width="0" height="0" className="ink-filter" aria-hidden="true">
    <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" result="rough" />
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.9" result="holes" />
      <feComposite in="rough" in2="holes" operator="in" />
    </filter>
  </svg>
);

// A fee slip on coloured paper. The paper colour is the status:
// yellow = unpaid, green = paid, pink = rejected or fake.
export function Slip({ status, title, number, rows, stamp, children, label }) {
  return (
    <section className="slip" data-status={status} aria-label={label || title}>
      <header>
        <h2>{title}</h2>
        {number && <p className="slip-number" translate="no">{number}</p>}
      </header>
      <dl>
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {children}
      {stamp}
    </section>
  );
}

const STAMPS = { paid: ['Paid', 'ink'], rejected: ['Rejected', 'red'] };

export function ChallanSlip({ challan, user, justPaid }) {
  const [text, tone] = STAMPS[challan.status] || [];
  const verifyUrl = `${window.location.origin}/verify?number=${challan.challanNumber}&code=${challan.verificationCode}`;
  return (
    <Slip
      status={challan.status}
      title="Fee challan"
      number={challan.challanNumber}
      stamp={text && <Stamp key={challan.status} tone={tone} animate={justPaid}>{text}</Stamp>}
      rows={[
        ['Student', user.name],
        ['Roll number', <span translate="no">{user.rollNumber}</span>],
        ['Term', `${challan.term}, semester ${challan.semester}`],
        ['Amount', <strong className="amount">{rupees(challan.amount)}</strong>],
        ['Due date', day(challan.dueDate)],
        ...(challan.status === 'paid' ? [
          ['Paid on', dateTime(challan.paidAt)],
          ['Verification code', <strong className="code" translate="no">{challan.verificationCode}</strong>],
        ] : []),
      ]}
    >
      {challan.status === 'paid' && (
        <div className="slip-qr">
          <QRCodeSVG value={verifyUrl} size={92} bgColor="transparent" fgColor="#16241F" title="QR code that opens the verify page" />
          <p>Scan to check that this challan is genuine.</p>
        </div>
      )}
    </Slip>
  );
}
