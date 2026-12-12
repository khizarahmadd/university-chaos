// One small picture per section, in the gold and ivory of the logo. The same
// picture is used on the box, in the menu and in the banner of its page.
// The parts with a class can move (see "pictures" in theme.css).
const G = '#e2b64c';
const L = '#fbe9b4';
const W = '#f7f1e2';
const N = '#0d2c5e';

const ART = {
  fee: (
    <>
      <path d="M34 8h52v62l-6.500-5-6.500 5-6.500-5-6.500 5-6.500-5-6.500 5-6.500-5-6.500 5z" fill={W} />
      <path d="M43 20h24M43 29h34" stroke={N} strokeWidth="3" strokeLinecap="round" opacity=".35" />
      <g className="art-stamp">
        <rect x="46" y="38" width="46" height="21" rx="4" fill={N} stroke={G} strokeWidth="3" />
        <path d="M61 48l6 5 11-10" fill="none" stroke={G} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </>
  ),
  seats: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const x = 18 + (i % 4) * 23;
    const y = 12 + Math.floor(i / 4) * 32;
    return (
      <g key={i} className={i === 6 ? 'art-seat' : undefined} opacity={i === 7 ? 0.4 : 1}>
        <rect x={x} y={y} width="16" height="13" rx="4" fill={i < 6 ? G : L} />
        <path d={`M${x - 2} ${y + 9}v9h20v-9`} fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }),
  books: (
    <>
      <rect x="26" y="57" width="66" height="14" rx="2" fill={G} />
      <rect x="32" y="42" width="58" height="14" rx="2" fill={W} />
      <path d="M34 57v14M82 57v14M40 42v14M82 42v14" stroke={N} strokeWidth="2.500" />
      <g className="art-book">
        <path d="M60 34C52 26 42 25 30 27V10c12-2 22-1 30 7 8-8 18-9 30-7v17c-12-2-22-1-30 7z" fill={L} />
        <path d="M60 17v17" stroke={N} strokeWidth="2.500" />
      </g>
    </>
  ),
  calendar: (
    <>
      <rect x="28" y="14" width="64" height="58" rx="5" fill={W} />
      <path d="M28 19a5 5 0 0 1 5-5h54a5 5 0 0 1 5 5v10H28z" fill={G} />
      <path d="M43 8v11M77 8v11" stroke={L} strokeWidth="5" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={37 + (i % 4) * 13} y={37 + Math.floor(i / 4) * 16} width="7" height="7" rx="1.500" fill={N} opacity=".3" />)}
      <circle className="art-day" cx="66.500" cy="56.500" r="9" fill="none" stroke={G} strokeWidth="3.500" />
    </>
  ),
  clock: (
    <>
      <circle cx="60" cy="41" r="31" fill={W} stroke={G} strokeWidth="5" />
      <path d="M60 16v5M60 61v5M35 41h5M80 41h5" stroke={N} strokeWidth="3" strokeLinecap="round" opacity=".5" />
      <path d="M60 41l11 9" stroke={N} strokeWidth="4.500" strokeLinecap="round" />
      <path className="art-hand" d="M60 41V21" stroke={G} strokeWidth="3.500" strokeLinecap="round" />
      <circle cx="60" cy="41" r="4" fill={N} />
    </>
  ),
  cap: (
    <>
      <path d="M38 40v16c0 7 10 12 22 12s22-5 22-12V40L60 51z" fill={G} />
      <path d="M60 12l44 20-44 20-44-20z" fill={W} />
      <g className="art-tassel">
        <path d="M60 32l32 7v18" fill="none" stroke={G} strokeWidth="3" strokeLinejoin="round" />
        <path d="M88 57h8l2 13H86z" fill={L} />
      </g>
    </>
  ),
  bell: (
    <g className="art-bell">
      <circle cx="60" cy="9" r="4" fill={W} />
      <path d="M60 11c-14 0-21 10-21 23 0 13-5 17-9 23h60c-4-6-9-10-9-23 0-13-7-23-21-23z" fill={G} />
      <path d="M52 63a8 8 0 0 0 16 0z" fill={W} />
    </g>
  ),
  verify: (
    <>
      <path d="M60 7l30 10v20c0 18-13 29-30 35-17-6-30-17-30-35V17z" fill={W} stroke={G} strokeWidth="4" strokeLinejoin="round" />
      <path className="art-check" d="M46 39l10 10 19-20" pathLength="1" fill="none" stroke="#b5831f" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  people: (
    <>
      <path d="M19 70c0-13 8-21 18-21s18 8 18 21zM65 70c0-13 8-21 18-21s18 8 18 21z" fill={G} />
      <circle cx="37" cy="35" r="10" fill={G} />
      <circle cx="83" cy="35" r="10" fill={G} />
      <g className="art-person" fill={W} stroke={N} strokeWidth="2.500">
        <path d="M38 71c0-16 9-27 22-27s22 11 22 27z" />
        <circle cx="60" cy="27" r="12" />
      </g>
    </>
  ),
  door: (
    <>
      <path d="M24 72V36a36 28 0 0 1 72 0v36" fill="none" stroke={W} strokeWidth="7" />
      <path d="M33 71V38a27 21 0 0 1 54 0v33z" fill={L} opacity=".3" />
      <g fill="none" stroke={G} strokeWidth="3">
        <path className="art-gate-l" d="M34 70V38a26 20 0 0 1 25-19v51zM43 26v44M51 20v50" />
        <path className="art-gate-r" d="M86 70V38a26 20 0 0 0-25-19v51zM77 26v44M69 20v50" />
      </g>
    </>
  ),
  columns: (
    <>
      <path d="M60 7l43 20H17z" fill={G} />
      <path d="M18 27h84v6H18zM18 66h84v6H18z" fill={W} />
      <path d="M31 35v30M50 35v30M70 35v30M89 35v30" stroke={W} strokeWidth="8" />
      <path d="M49 20c0-6 8-6 11 0s11 6 11 0-8-6-11 0-11 6-11 0z" fill="none" stroke={N} strokeWidth="2.500" />
    </>
  ),
};

export default function Art({ name }) {
  return <svg className="art" viewBox="0 0 120 80" aria-hidden="true">{ART[name]}</svg>;
}

// A drawn stand-in for the photo: the project uses no pictures of real people.
export function Avatar({ student }) {
  return (
    <svg className="avatar" viewBox="0 0 200 220" role="img" aria-label="Placeholder picture">
      <rect width="200" height="220" fill="#dfe6f2" />
      <path d="M0 150c50-34 150-34 200 0v70H0z" fill="#c3cfe4" />
      <path d="M22 220c2-46 32-66 78-66s76 20 78 66z" fill={N} />
      <path d="M78 156l22 30 22-30-6-14H84z" fill={W} />
      <path d="M100 172l7 10-4 38h-6l-4-38z" fill="#b5831f" />
      <path d="M83 120h34v30c-8 12-26 12-34 0z" fill="#6f8abb" />
      <ellipse cx="100" cy="94" rx="35" ry="43" fill="#8fa7d1" />
      {student && (
        <>
          <path d="M66 50v16c16 10 52 10 68 0V50l-34 12z" fill={N} />
          <path d="M100 16l70 25-70 25-70-25z" fill="#001a3e" />
          <path d="M100 41l52 9v32" fill="none" stroke={G} strokeWidth="3.500" />
          <circle cx="152" cy="85" r="5" fill={G} />
        </>
      )}
    </svg>
  );
}
