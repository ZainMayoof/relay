import { Link } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { allPages } from './api.js';
import { day } from './domain.js';
import { Empty, PageTitle, Resource, useResource } from './ui.jsx';
export function Overview() {
  const {user}=useAuth();
  const state=useResource(async signal=>{
    const [requests,units,users]=await Promise.all([allPages('/requests',{},signal),allPages('/equipment-units',{},signal),user.role==='admin'?allPages('/users',{},signal):[]]);
    return {requests,units,users};
  },[user.role]);
  return <><PageTitle eyebrow={user.role==='admin'?'Administration':'DLAB operations'} title="Overview" description={'Welcome, '+user.name+'. Here is the latest activity.'}><button onClick={state.reload}>Refresh</button></PageTitle><Resource state={state}>{({requests,units,users})=>{
    const checked=requests.filter(r=>r.status==='checked_out');
    const today=new Date().toISOString().slice(0,10);
    const due=[...checked].sort((a,b)=>a.endDate.localeCompare(b.endDate));
    return <><div className="stats">{[['Pending requests',requests.filter(r=>r.status==='pending').length],['Checked out',checked.length],['Maintenance units',units.filter(u=>u.serviceStatus==='maintenance').length],user.role==='admin'?['Active users',users.filter(u=>u.isActive).length]:['Overdue requests',checked.filter(r=>day(r.endDate)<today).length]].map(([name,count])=><div className="stat" key={name}><span>{name}</span><strong>{count}</strong></div>)}</div><div className="split"><section><div className="section-heading"><h2>Upcoming and overdue returns</h2><Link to="/requests">View requests</Link></div>{due.length ? <div className="table-wrap"><table><thead><tr><th>Request</th><th>Due date (UTC)</th><th>Timing</th></tr></thead><tbody>{due.slice(0,8).map(r=><tr key={r._id}><td><Link to={'/requests/'+r._id}>{r._id.slice(-8)}</Link></td><td>{day(r.endDate)}</td><td>{day(r.endDate)<today?'Overdue':day(r.endDate)===today?'Due today':'Upcoming'}</td></tr>)}</tbody></table></div>:<div className="panel"><Empty title="No equipment checked out"/></div>}</section><aside className="panel"><h2>Quick actions</h2><div className="link-list"><Link to="/requests">Review borrowing requests</Link><Link to="/inventory">Manage inventory</Link><Link to="/equipment">Manage equipment types</Link>{user.role==='admin' && <><Link to="/users">Manage users</Link><Link to="/audit">Review audit log</Link></>}</div></aside></div><p className="help">Totals include all retrieved pages. Refresh to reflect recent changes.</p></>;
  }}</Resource></>;
}
