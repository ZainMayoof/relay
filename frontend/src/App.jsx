import { useState } from 'react';
import { Routes, Route, Navigate, NavLink, Outlet, Link } from 'react-router-dom';
import { AuthProvider, Guard, Login, useAuth } from './auth.jsx';
import { api } from './api.js';
import { home, label } from './domain.js';
import { ErrorMessage, RouteFocus } from './ui.jsx';
import { BorrowerHome, Catalog, RequestWizard } from './borrower.jsx';
import { Requests, RequestDetail } from './requests.jsx';
import { Overview } from './overview.jsx';
import { Management } from './management.jsx';
import { Audit } from './audit.jsx';
import { PhotoCredits } from './photos.jsx';
const navigation = {
  borrower: [['Home', '/borrower'], ['Equipment', '/catalog'], ['My requests', '/my-requests']],
  staff: [['Overview', '/staff'], ['Requests', '/requests'], ['Inventory', '/inventory'], ['Equipment', '/equipment']],
  admin: [['Overview', '/admin'], ['Requests', '/requests'], ['Inventory', '/inventory'], ['Equipment', '/equipment'], ['Users', '/users'], ['Audit log', '/audit']]
};
function Layout() {
  const { user, setUser } = useAuth();
  const [error, setError] = useState(null), [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true); setError(null);
    try { await api('/auth/logout', { method: 'POST' }); setUser(null); }
    catch (e) { setError(e); } finally { setBusy(false); }
  }
  return <><a className="skip-link" href="#main">Skip to content</a><header className="topbar"><Link className="wordmark" to={home(user.role)} aria-label="Relay home">relay<span>DLAB</span></Link><div className="account"><div><strong>{user.name}</strong><span>{label(user.role)}</span></div><button onClick={logout} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button></div></header><nav className="nav" aria-label="Main navigation">{navigation[user.role].map(([name, to]) => <NavLink key={to} to={to} end>{name}</NavLink>)}</nav><main id="main" tabIndex="-1" className="main"><RouteFocus/><ErrorMessage error={error}/><Outlet/></main><footer>Relay <Link to="/photo-credits">Photo credits</Link><span>DLAB equipment management</span></footer></>;
}
function Index() { const { user } = useAuth(); return <Navigate to={home(user.role)} replace/>; }
export function App() {
  return <AuthProvider><Routes><Route path="/login" element={<Login/>}/><Route element={<Guard/>}><Route element={<Layout/>}><Route index element={<Index/>}/><Route path="/photo-credits" element={<PhotoCredits/>}/><Route element={<Guard allowed={["borrower"]}/>}><Route path="/borrower" element={<BorrowerHome/>}/><Route path="/catalog" element={<Catalog/>}/><Route path="/request/new" element={<RequestWizard/>}/><Route path="/my-requests" element={<Requests/>}/><Route path="/my-requests/:id" element={<RequestDetail/>}/></Route><Route element={<Guard allowed={["staff","admin"]}/>}><Route path="/staff" element={<Overview/>}/><Route path="/requests" element={<Requests/>}/><Route path="/requests/:id" element={<RequestDetail/>}/><Route path="/inventory" element={<Management key="unit" kind="unit"/>}/><Route path="/equipment" element={<Management key="type" kind="type"/>}/></Route><Route element={<Guard allowed={["admin"]}/>}><Route path="/admin" element={<Overview/>}/><Route path="/users" element={<Management key="user" kind="user"/>}/><Route path="/audit" element={<Audit/>}/></Route><Route path="*" element={<div className="empty"><h1>Page not found</h1><Link to="/">Return home</Link></div>}/></Route></Route></Routes></AuthProvider>;
}
