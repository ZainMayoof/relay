import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, setUnauthorizedHandler } from './api.js';
import { home, roles } from './domain.js';
import { ErrorMessage, Field } from './ui.jsx';
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    setUnauthorizedHandler(() => { if (active) setUser(null); });
    setLoading(true); setError(null);
    api('/auth/me').then(data => { if (active) setUser(data); }).catch(e => {
      if (active && e.status !== 401) setError(e);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; setUnauthorizedHandler(() => {}); };
  }, [version]);
  return <AuthContext.Provider value={{ user, setUser: next => { setError(null); setUser(next); }, loading, error, retry: () => setVersion(v => v + 1) }}>{children}</AuthContext.Provider>;
}
export function Guard({ allowed = roles }) {
  const { user, loading, error, retry } = useAuth();
  const location = useLocation();
  if (loading) return <div className="loading" role="status">Checking your session…</div>;
  if (error) return <div className="panel narrow"><ErrorMessage error={error}/><button onClick={retry}>Try again</button></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }}/>;
  if (!roles.includes(user.role)) return <div className="panel">Your account role is not supported. Contact your administrator.</div>;
  if (!allowed.includes(user.role)) return <Navigate to={home(user.role)} replace/>;
  return <Outlet/>;
}
export function Login() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(null);
    const form = new FormData(e.currentTarget);
    try {
      const user = await api('/auth/login', { method: 'POST', body: { email: form.get('email'), password: form.get('password') } });
      auth.setUser(user);
      const from = location.state?.from;
      navigate(from?.startsWith('/') && !from.startsWith('//') && from !== '/login' ? from : home(user.role), { replace: true });
    } catch (e) { setError(e); } finally { setBusy(false); }
  }
  if (!auth.loading && auth.user) return <Navigate to={home(auth.user.role)} replace/>;
  return <div className="login"><section className="login-story"><div className="wordmark">relay<span>DLAB</span></div><div><p className="eyebrow">Equipment, organized.</p><h1>Make room for<br/>your next idea.</h1></div><img className="login-story-photo" src="/photos/aubh-dlab.webp" alt="Students working together in the AUBH DLAB" width="1500" height="1000"/><p className="caption">DLAB equipment management</p></section><main id="main" tabIndex="-1" className="login-form"><div className="narrow"><p className="eyebrow">Welcome to Relay</p><h1>Sign in</h1><p className="muted">Use the account provided by your administrator.</p><form onSubmit={submit}><Field label="Email"><input name="email" type="email" autoComplete="username" required autoFocus/></Field><Field label="Password"><input name="password" type="password" autoComplete="current-password" required/></Field><ErrorMessage error={error}/><button className="primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form><p className="help">Need access? Contact your DLAB administrator.</p></div></main></div>;
}
