import { EquipmentPhoto } from './photos.jsx';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { allPages, api, equipmentTypes, query } from './api.js';
import { day, validDates, validItems } from './domain.js';
import { Empty, ErrorMessage, Field, PageTitle, Pager, Resource, Status, useResource } from './ui.jsx';
export function BorrowerHome() {
  const { user } = useAuth();
  const state = useResource(async signal => {
    const [types, requests] = await Promise.all([equipmentTypes('borrower', signal), allPages('/requests/mine', {}, signal)]);
    return { types, requests };
  }, []);
  return <><PageTitle eyebrow="Your workspace" title={'Welcome, ' + user.name} description="Everything you need for your next lab session."/><section className="hero"><div className="hero-copy"><p className="eyebrow">Explore. Request. Create.</p><h2>The right equipment for your next idea.</h2><p className="muted">Browse the DLAB catalog and plan your borrowing dates.</p><Link className="button primary" to="/catalog">Browse equipment</Link></div><EquipmentPhoto name="Arduino Uno R3"/></section><Resource state={state}>{({ types, requests }) => <><div className="stats"><div className="stat"><span>Equipment types</span><strong>{types.length}</strong></div>{[['pending','Pending requests'],['approved','Approved requests'],['checked_out','Checked out']].map(([status, name]) => <div className="stat" key={status}><span>{name}</span><strong>{requests.filter(r => r.status === status).length}</strong></div>)}</div><div className="section-heading"><h2>Recent requests</h2><Link to="/my-requests">View all requests</Link></div>{requests.length ? <div className="table-wrap"><table><thead><tr><th>Request</th><th>Equipment</th><th>Dates (UTC)</th><th>Status</th></tr></thead><tbody>{requests.slice(0,5).map(r => <tr key={r._id}><td><Link to={'/my-requests/' + r._id}>{r._id.slice(-8)}</Link></td><td>{r.items.map(i => (types.find(t => t._id === i.equipmentTypeId)?.name || i.equipmentTypeId) + ' × ' + i.quantity).join(', ')}</td><td>{day(r.startDate)} – {day(r.endDate)}</td><td><Status value={r.status}/></td></tr>)}</tbody></table></div> : <Empty title="No requests yet">Browse equipment to start your first request.</Empty>}</>}</Resource></>;
}
export function Catalog() {
  const state = useResource(signal => equipmentTypes('borrower', signal), []);
  const [search, setSearch] = useState(''), [category, setCategory] = useState(''), [page, setPage] = useState(1);
  return <><PageTitle eyebrow="DLAB catalog" title="Equipment" description="Find equipment and check availability for your borrowing dates."><Link className="button primary" to="/request/new">New request</Link></PageTitle><Resource state={state}>{types => {
    const filtered = types.filter(t => (!category || t.category === category) && (t.name + ' ' + t.description).toLowerCase().includes(search.toLowerCase()));
    return <><div className="toolbar"><Field label="Search equipment"><input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search by name or description"/></Field><Field label="Category"><select value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}><option value="">All categories</option>{[...new Set(types.map(t => t.category))].sort().map(c => <option key={c}>{c}</option>)}</select></Field></div>{filtered.length ? <div className="grid">{filtered.slice((page-1)*12,page*12).map(t => <article className="card" key={t._id}><EquipmentPhoto name={t.name}/><span className="category">{t.category}</span><h3>{t.name}</h3><p className="card-description">{t.description || 'No description provided.'}</p>{t.specifications && Object.keys(t.specifications).length > 0 && <details><summary>Specifications</summary><pre>{JSON.stringify(t.specifications,null,2)}</pre></details>}<div className="actions"><Link className="button" to={'/request/new?equipment=' + t._id}>Request equipment</Link></div></article>)}</div> : <Empty>No equipment matches these filters.</Empty>}<Pager page={page} total={filtered.length} onChange={setPage}/></>;
  }}</Resource></>;
}
export function RequestWizard() {
  const state = useResource(signal => equipmentTypes('borrower', signal), []);
  return <><PageTitle eyebrow="Borrow equipment" title="New request" description="Choose equipment, select dates, check availability, and review."/><Resource state={state}>{types => <Wizard types={types}/>}</Resource></>;
}
export function Wizard({ types }) {
  const [params] = useSearchParams();
  const selected = types.find(t => t._id === params.get('equipment'));
  const [items, setItems] = useState(selected ? [{ equipmentTypeId: selected._id, quantity: 1 }] : []);
  const [step, setStep] = useState(0), [search,setSearch] = useState('');
  const [startDate, setStart] = useState(''), [endDate, setEnd] = useState('');
  const [availability, setAvailability] = useState(null), [error,setError] = useState(null);
  const [busy,setBusy] = useState(false), [confirmed,setConfirmed] = useState(false), [result,setResult] = useState(null), [uncertain,setUncertain] = useState(false);
  function changeItems(next) { setItems(next); setAvailability(null); setConfirmed(false); }
  async function check() {
    setBusy(true); setError(null); setAvailability(null);
    try {
      const result = [];
      // Keep the availability check bounded rather than flooding the API.
      for (const item of items) result.push(await api('/equipment-types/' + item.equipmentTypeId + '/availability' + query({startDate,endDate})));
      setAvailability(result); setStep(2);
    } catch(e) { setError(e); } finally { setBusy(false); }
  }
  async function submit() {
    if (busy || uncertain || !confirmed || !validItems(items) || !validDates(startDate,endDate)) return;
    setBusy(true); setError(null);
    try { setResult(await api('/requests',{method:'POST',body:{items,startDate,endDate}})); }
    catch(e) { setError(e); if (!e.status || e.status >= 500) setUncertain(true); }
    finally { setBusy(false); }
  }
  if (result) return <div className="panel"><p className="eyebrow">Request submitted</p><h2>Ready for staff review</h2><p>Your equipment is reserved only after approval.</p><p className="id">Request {result._id}</p><Link className="button primary" to={'/my-requests/' + result._id}>View request</Link></div>;
  const name = id => types.find(t => t._id === id)?.name || id;
  return <><ol className="steps">{['Equipment','Dates','Availability','Review'].map((text,i) => <li key={text} aria-current={step === i ? 'step' : undefined}>{i+1}. {text}</li>)}</ol><div className="split"><section className="panel"><h2>{['Choose equipment','Choose borrowing dates','Check availability','Review your request'][step]}</h2><ErrorMessage error={error}/>
    {step === 0 && <><Field label="Find equipment"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search the catalog"/></Field>{types.filter(t => t.name.toLowerCase().includes(search.toLowerCase())).map(t => {
      const item = items.find(i => i.equipmentTypeId === t._id);
      return <div className="select-item" key={t._id}><input aria-label={'Select ' + t.name} type="checkbox" checked={!!item} onChange={e=>changeItems(e.target.checked ? [...items,{equipmentTypeId:t._id,quantity:1}] : items.filter(i=>i.equipmentTypeId!==t._id))}/><div><h3>{t.name}</h3><p className="muted">{t.category}</p></div>{item && <Field label="Quantity"><input aria-label={'Quantity for ' + t.name} type="number" min="1" max="2147483647" step="1" value={Number.isNaN(item.quantity) ? '' : item.quantity} onChange={e=>changeItems(items.map(i=>i.equipmentTypeId===t._id?{...i,quantity:e.target.value === '' ? NaN : Number(e.target.value)}:i))}/></Field>}</div>;
    })}{!types.length && <Empty title="No equipment available"/>}<div className="actions"><button className="primary" disabled={!validItems(items)} onClick={()=>setStep(1)}>Continue</button></div></>}
    {step === 1 && <><p className="muted">Dates include both the first and last day, in UTC.</p><div className="form-grid"><Field label="Start date"><input type="date" required value={startDate} onChange={e=>{setStart(e.target.value);setAvailability(null);setConfirmed(false);}}/></Field><Field label="End date"><input type="date" required min={startDate || undefined} value={endDate} onChange={e=>{setEnd(e.target.value);setAvailability(null);setConfirmed(false);}}/></Field></div>{startDate && endDate && !validDates(startDate,endDate) && <ErrorMessage error="Enter valid dates with the end on or after the start."/>}<div className="actions"><button disabled={busy} onClick={()=>setStep(0)}>Back</button><button className="primary" disabled={busy || !validDates(startDate,endDate)} onClick={check}>{busy?'Checking…':'Check availability'}</button></div></>}
    {step === 2 && <><p className="notice">Availability is advisory and can change. Staff approval allocates equipment; submitting a request does not reserve it.</p><ul className="review-list">{items.map(i => <li key={i.equipmentTypeId}><span>{name(i.equipmentTypeId)}<small className="muted"> · Requested: {i.quantity}</small></span><span>{availability?.find(a=>a.equipmentTypeId===i.equipmentTypeId)?.availableCount ?? '—'} available</span></li>)}</ul>{items.some(i=>(availability?.find(a=>a.equipmentTypeId===i.equipmentTypeId)?.availableCount ?? 0)<i.quantity) && <p className="notice">Some quantities exceed current availability. You can revise your equipment or dates, or submit for staff review.</p>}<div className="actions"><button disabled={busy} onClick={()=>setStep(1)}>Change dates</button><button disabled={busy} onClick={check}>{busy?'Checking…':'Refresh availability'}</button><button className="primary" disabled={busy || !availability} onClick={()=>setStep(3)}>Continue</button></div></>}
    {step === 3 && <><dl className="details"><div><dt>Start date (UTC)</dt><dd>{startDate}</dd></div><div><dt>End date (UTC)</dt><dd>{endDate}</dd></div></dl><ul className="review-list">{items.map(i=><li key={i.equipmentTypeId}><span>{name(i.equipmentTypeId)}</span><strong>{i.quantity}</strong></li>)}</ul><label className="checkline"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I have reviewed the equipment and dates. Availability is subject to staff approval.</label>{uncertain && <p className="notice">We could not confirm whether this request was saved. <Link to="/my-requests">Check My requests</Link> before creating another request.</p>}<div className="actions"><button disabled={busy || uncertain} onClick={()=>setStep(2)}>Back</button><button className="primary" disabled={busy || !confirmed || uncertain} onClick={submit}>{busy?'Submitting…':'Submit request'}</button></div></>}
  </section><aside className="panel"><h2>Your selection</h2>{items.length ? <ul className="review-list">{items.map(i=><li key={i.equipmentTypeId}><span>{name(i.equipmentTypeId)}</span><span>× {Number.isNaN(i.quantity)?'—':i.quantity}</span></li>)}</ul> : <p className="muted">Select one or more equipment types.</p>}<p className="help">Requests are reviewed by DLAB staff. You can cancel while a request is pending.</p></aside></div></>;
}
