import { Children, cloneElement, isValidElement, useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
export function useResource(loader, dependencies = []) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, data: null, error: null });
    Promise.resolve().then(() => loader(controller.signal)).then(
      data => { if (!controller.signal.aborted) setState({ loading: false, data, error: null }); },
      error => { if (!controller.signal.aborted) setState({ loading: false, data: null, error }); }
    );
    return () => controller.abort();
  }, [...dependencies, version]);
  return { ...state, reload: () => setVersion(v => v + 1) };
}
export function ErrorMessage({ error }) {
  return error ? <div className="message error" role="alert">{error.message || error}</div> : null;
}
export function Resource({ state, children }) {
  if (state.loading) return <div className="loading" role="status">Loading…</div>;
  if (state.error) return <div className="panel"><ErrorMessage error={state.error}/><button onClick={state.reload}>Try again</button></div>;
  return children(state.data);
}
export function PageTitle({ eyebrow, title, description, children }) {
  return <div className="page-title"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="muted">{description}</p>}</div><div className="actions">{children}</div></div>;
}
export function Field({ label, children, hint }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label>{Children.map(children, child => isValidElement(child) && ['input','select','textarea'].includes(child.type) ? cloneElement(child, { id, 'aria-describedby': hint ? id + '-hint' : undefined }) : child)}{hint && <small id={id + '-hint'}>{hint}</small>}</div>;
}
export function Empty({ title = 'No records found', children }) {
  return <div className="empty"><h3>{title}</h3>{children && <p className="muted">{children}</p>}</div>;
}
export function Status({ value }) { return <span className="status">{String(value).replaceAll('_', ' ')}</span>; }
export function Pager({ page, total, size = 12, onChange }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return <div className="pager"><span>{total ? (page - 1) * size + 1 : 0}–{Math.min(page * size, total)} of {total}</span><div className="actions"><button disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button></div></div>;
}
export function Modal({ title, children, onClose, busy = false }) {
  const ref = useRef(null);
  useEffect(() => { const el = ref.current; el.showModal(); return () => el.close(); }, []);
  return <dialog ref={ref} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }} aria-labelledby="dialog-title"><div className="dialog-header"><h2 id="dialog-title">{title}</h2><button type="button" disabled={busy} onClick={onClose}>Close</button></div>{children}</dialog>;
}
export function RouteFocus() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = 'Relay | DLAB equipment';
    document.getElementById('main')?.focus();
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return null;
}
