import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { allPages, api, equipmentTypes } from './api.js';
import { actionsFor, conditions, day, label, statuses } from './domain.js';
import { Empty, ErrorMessage, Field, Modal, PageTitle, Pager, Resource, Status, useResource } from './ui.jsx';
async function requestData(role, signal) {
  const [requests, types, units, users] = await Promise.all([
    allPages(role === 'borrower' ? '/requests/mine' : '/requests', {}, signal),
    equipmentTypes(role, signal),
    role !== 'borrower' ? allPages('/equipment-units',{},signal) : [],
    role === 'admin' ? allPages('/users',{},signal) : []
  ]);
  return { requests, types, units, users };
}
export function Requests() {
  const {user} = useAuth();
  const state = useResource(signal=>requestData(user.role,signal),[user.role]);
  const [status,setStatus] = useState(''), [search,setSearch] = useState(''), [page,setPage] = useState(1);
  const prefix = user.role === 'borrower' ? '/my-requests' : '/requests';
  return <><PageTitle eyebrow={user.role === 'borrower' ? 'Your borrowing history' : 'Borrowing management'} title={user.role === 'borrower' ? 'My requests' : 'Requests'} description="Track requests from submission through return.">{user.role === 'borrower' && <Link className="button primary" to="/request/new">New request</Link>}<button onClick={state.reload}>Refresh</button></PageTitle><Resource state={state}>{({requests,types,users})=>{
    const typeName=id=>types.find(t=>t._id===id)?.name || id;
    const filtered=requests.filter(r=>(!status || r.status===status) && (r._id+' '+r.items.map(i=>typeName(i.equipmentTypeId)).join(' ')).toLowerCase().includes(search.toLowerCase()));
    const currentPage=Math.min(page,Math.max(1,Math.ceil(filtered.length/12)));
    return <><div className="toolbar"><Field label="Search requests"><input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="Request ID or equipment"/></Field><Field label="Status"><select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">All statuses</option>{statuses.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></Field></div>{filtered.length ? <div className="table-wrap"><table><thead><tr><th>Request</th>{user.role!=='borrower' && <th>Borrower</th>}<th>Equipment</th><th>Dates (UTC)</th><th>Status</th><th><span className="visually-hidden">Details</span></th></tr></thead><tbody>{filtered.slice((currentPage-1)*12,currentPage*12).map(r=><tr key={r._id}><td><Link to={prefix+'/'+r._id}>{r._id.slice(-8)}</Link><small>{day(r.requestedAt)}</small></td>{user.role!=='borrower' && <td className="id">{users.find(u=>u._id===r.borrowerId)?.name || r.borrowerId}</td>}<td>{r.items.map(i=><div key={i.equipmentTypeId}>{typeName(i.equipmentTypeId)} × {i.quantity}</div>)}</td><td>{day(r.startDate)}<br/>{day(r.endDate)}</td><td><Status value={r.status}/></td><td><Link to={prefix+'/'+r._id}>View</Link></td></tr>)}</tbody></table></div> : <Empty>No requests match these filters.</Empty>}<Pager page={currentPage} total={filtered.length} onChange={setPage}/></>;
  }}</Resource></>;
}
export function RequestDetail() {
  const {id} = useParams(), {user} = useAuth();
  const state = useResource(signal=>requestData(user.role,signal),[user.role,id]);
  const [action,setAction] = useState(null);
  const prefix = user.role==='borrower'?'/my-requests':'/requests';
  return <><Link to={prefix}>Back to requests</Link><Resource state={state}>{({requests,types,units,users})=>{
    const request=requests.find(r=>r._id===id);
    if (!request) return <Empty title="Request not found">This request may be unavailable or outside your access.</Empty>;
    const allocated=units.filter(u=>u.activeCheckoutRequestId===id);
    return <><PageTitle eyebrow="Request details" title={'Request '+id.slice(-8)} description={'Submitted '+day(request.requestedAt)}><Status value={request.status}/><button onClick={state.reload}>Refresh</button></PageTitle><div className="split"><div><section className="panel"><h2>Equipment and dates</h2><dl className="details"><div><dt>Start date (UTC)</dt><dd>{day(request.startDate)}</dd></div><div><dt>End date (UTC)</dt><dd>{day(request.endDate)}</dd></div>{user.role!=='borrower' && <div><dt>Borrower</dt><dd>{users.find(u=>u._id===request.borrowerId)?.name || <span className="id">{request.borrowerId}</span>}</dd></div>}<div><dt>Full request ID</dt><dd className="id">{id}</dd></div></dl><ul className="review-list">{request.items.map(i=><li key={i.equipmentTypeId}><span>{types.find(t=>t._id===i.equipmentTypeId)?.name || i.equipmentTypeId}</span><span>× {i.quantity}</span></li>)}</ul></section>{allocated.length>0 && <section className="panel"><h2>Checked-out units</h2><ul className="review-list">{allocated.map(u=><li key={u._id}><span>{u.assetTag}</span><span>{label(u.condition)}</span></li>)}</ul></section>}{request.returnNotes && <section className="panel"><h2>Return notes</h2><p>{request.returnNotes}</p></section>}</div><aside className="panel"><h2>Request activity</h2><dl>{[['requestedAt','Submitted'],['reviewedAt','Reviewed'],['checkedOutAt','Checked out'],['returnedAt','Returned']].filter(([field])=>request[field]).map(([field,text])=><div key={field}><dt>{text}</dt><dd>{new Date(request[field]).toLocaleString()}</dd></div>)}</dl><div className="actions">{actionsFor(request,user.role).map(a=><button key={a} className={['reject','cancel'].includes(a)?'danger':'primary'} onClick={()=>setAction(a)}>{a==='checkout'?'Check out':label(a)}</button>)}</div>{request.status==='approved' && user.role!=='borrower' && <p className="help">Checkout is allowed only within the reserved dates, in UTC. Allocation details become visible here after checkout.</p>}{request.status==='pending' && <p className="help">Equipment is reserved only after staff approval.</p>}</aside></div>{action && <RequestAction action={action} request={request} units={allocated} onClose={()=>setAction(null)} onDone={()=>{setAction(null);state.reload();}}/>}</>;
  }}</Resource></>;
}
function RequestAction({action,request,units,onClose,onDone}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState(null),[notes,setNotes]=useState(''),[changes,setChanges]=useState({}),[uncertain,setUncertain]=useState(false);
  async function submit(e) {
    e.preventDefault(); if(busy || uncertain) return; setBusy(true);setError(null);
    try {
      await api('/requests/'+request._id+'/'+action,{method:action==='cancel'?'PATCH':'POST',...(action==='return'?{body:{returnNotes:notes,units:Object.entries(changes).map(([equipmentUnitId,condition])=>({equipmentUnitId,condition}))}}:{})});
      onDone();
    } catch(e){setError(e);if(!e.status || e.status>=500)setUncertain(true);} finally{setBusy(false);}
  }
  const text={approve:'Approve this request and allocate available equipment for all requested dates?',reject:'Reject this pending request?',cancel:'Cancel this pending request?',checkout:'Confirm that the allocated equipment is being handed to the borrower.',return:'Confirm that all equipment for this request has been returned.'};
  return <Modal title={label(action==='checkout'?'check out':action)+' request'} onClose={onClose} busy={busy}><form onSubmit={submit}><p>{text[action]}</p>{action==='return' && <><Field label="Return notes"><textarea value={notes} onChange={e=>setNotes(e.target.value)}/></Field>{units.map(u=><Field key={u._id} label={'Condition · '+u.assetTag}><select value={changes[u._id] || u.condition} onChange={e=>setChanges({...changes,[u._id]:e.target.value})}>{conditions.map(c=><option key={c} value={c}>{label(c)}</option>)}</select></Field>)}</>}<ErrorMessage error={error}/>{uncertain && <p className="notice">The outcome could not be confirmed. Close this dialog and refresh the request before trying again.</p>}<div className="actions"><button type="button" disabled={busy} onClick={onClose}>Go back</button><button className="primary" disabled={busy || uncertain}>{busy?'Saving…':'Confirm '+(action==='checkout'?'checkout':action)}</button></div></form></Modal>;
}
