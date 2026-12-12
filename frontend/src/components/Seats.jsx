// Small courses show every seat, so "3 seats, 2 taken" can be seen at a glance.
// Larger courses show a bar.
export function Seats({ total, taken }) {
  const free = total - taken;
  const label = free === 0 ? 'Full' : `${free} of ${total} seats free`;
  return (
    <div className="seats" data-level={free === 0 ? 'full' : free <= 5 ? 'low' : 'ok'}>
      {total <= 12 ? (
        <span className="seat-row" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => <i key={i} data-taken={i < taken || undefined} />)}
        </span>
      ) : (
        <span className="seat-bar" aria-hidden="true"><i style={{ transform: `scaleX(${taken / total})` }} /></span>
      )}
      <span>{label}</span>
    </div>
  );
}
