import { useEffect, useId, useRef } from 'react';
import campus from '../assets/campus.webp';
import gate from '../assets/gate.webp';
import Art from './Art';

export function Button({ busy = false, disabled = false, variant = 'primary', className = '', children, type = 'button', ...props }) {
  return (
    <button type={type} className={`button ${className}`} data-variant={variant} {...props} disabled={busy || disabled} aria-busy={busy || undefined}>
      {busy && <span className="spinner" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}

export function Field({ label, hint, error, as: Tag = 'input', children, className = '', ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} autoComplete="off" aria-invalid={!!error} aria-describedby={note ? `${id}-note` : undefined} {...props}>{children}</Tag>
      {note && <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>{note}</p>}
    </div>
  );
}

// The banner of a page. Every section has its own drawing and shows its own
// part of the campus pictures.
const VIEWS = {
  fee: [campus, '50% 30%'], seats: [gate, '50% 74%'], books: [campus, '10% 58%'], calendar: [campus, '90% 58%'], clock: [campus, '50% 12%'],
  cap: [gate, '50% 24%'], bell: [campus, '25% 88%'], door: [gate, '50% 48%'], people: [campus, '75% 88%'], verify: [gate, '12% 60%'],
};

export function PageHeader({ title, children, actions, art }) {
  const [picture, position] = VIEWS[art];
  return (
    <header className="page-header marble">
      <img className="banner-photo" src={picture} width="1344" height="756" alt="" style={{ objectPosition: position }} />
      <Art name={art} />
      <div className="banner-text">
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="actions no-print">{actions}</div>}
    </header>
  );
}

export function Skeleton({ lines = 5 }) {
  return (
    <div className="skeleton" role="status">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: lines }, (_, i) => <span key={i} aria-hidden="true" />)}
    </div>
  );
}

export function Notice({ tone = 'info', title, children, action }) {
  return (
    <div className="notice" data-tone={tone} role={tone === 'danger' ? 'alert' : undefined}>
      <div>
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  );
}

// Shows loading, error (with retry) or the content. Used by every page.
export function Load({ state, lines, children }) {
  if (state.error && !state.data) {
    return (
      <Notice tone="danger" title="This page could not be loaded" action={<Button variant="secondary" onClick={() => state.reload()}>Try again</Button>}>
        {state.error.message}
      </Notice>
    );
  }
  if (!state.data) return <Skeleton lines={lines} />;
  return children(state.data);
}

export const Empty = ({ title, children }) => (
  <div className="empty">
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>
);

const STATUS = {
  paid: ['good', 'Paid'], generated: ['wait', 'Unpaid'], rejected: ['bad', 'Rejected'],
  registered: ['good', 'Registered'], waitlisted: ['wait', 'On waitlist'],
  open: ['good', 'Open'], closed: ['bad', 'Closed'], upcoming: ['wait', 'Not open yet'],
  published: ['good', 'Published'], hidden: ['wait', 'Not published'], revised: ['ink', 'Revised'],
};
export function Status({ value, children }) {
  const [tone, label] = STATUS[value] || ['wait', value];
  return <span className="status" data-tone={tone}>{children || label}</span>;
}

// On a phone each row becomes a small card; data-label shows the column name.
export function Table({ caption, columns, rows, rowKey = '_id' }) {
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>{columns.map((c) => <th key={c.label} scope="col" data-align={c.align}>{c.hideLabel ? <span className="sr-only">{c.label}</span> : c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[rowKey]}>
              {columns.map((c) => (
                <td key={c.label} data-label={c.hideLabel ? undefined : c.label} data-align={c.align}>{c.render ? c.render(row) : row[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ info, onPage }) {
  if (info.totalPages <= 1) return null;
  return (
    <nav className="pagination no-print" aria-label="Pages">
      <Button variant="secondary" disabled={info.page <= 1} onClick={() => onPage(info.page - 1)}>Previous</Button>
      <span>Page {info.page} of {info.totalPages}</span>
      <Button variant="secondary" disabled={info.page >= info.totalPages} onClick={() => onPage(info.page + 1)}>Next</Button>
    </nav>
  );
}

// Native <dialog>: the browser handles focus, Escape and the background.
export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="modal" data-wide={wide || undefined} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close">×</button>
      </header>
      {children}
    </dialog>
  );
}

export function Confirm({ title, children, confirmLabel, danger, busy, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="modal-body">{children}</div>
      <footer>
        <Button variant="secondary" onClick={onClose}>Go back</Button>
        <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </footer>
    </Modal>
  );
}
