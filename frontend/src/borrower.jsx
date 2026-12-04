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
  return <><PageTitle eyebrow="Your workspace" title={'Welcome, ' + user.name}/><section className="hero"><div className="hero-copy"><h2>The right equipment for your next idea.</h2><Link className="button primary" to="/catalog">Browse equipment</Link></div><EquipmentPhoto name="Arduino Uno R3"/></section><Resource state={state}>{({ types, requests }) => <><div className="stats borrower-home-stats"><div className="stat"><span>Equipment types</span><strong>{types.length}</strong></div>{[['pending','Pending requests'],['approved','Approved requests'],['checked_out','Checked out']].map(([status, name]) => <div className="stat" key={status}><span>{name}</span><strong>{requests.filter(r => r.status === status).length}</strong></div>)}</div><div className="section-heading"><h2>Recent requests</h2><Link to="/my-requests">View all requests</Link></div>{requests.length ? <div className="table-wrap"><table><thead><tr><th>Request</th><th>Equipment</th><th>Dates (UTC)</th><th>Status</th></tr></thead><tbody>{requests.slice(0,5).map(r => <tr key={r._id}><td><Link to={'/my-requests/' + r._id}>{r._id.slice(-8)}</Link></td><td>{r.items.map(i => (types.find(t => t._id === i.equipmentTypeId)?.name || i.equipmentTypeId) + ' × ' + i.quantity).join(', ')}</td><td>{day(r.startDate)} – {day(r.endDate)}</td><td><Status value={r.status}/></td></tr>)}</tbody></table></div> : <Empty title="No requests yet">Browse equipment to start your first request.</Empty>}</>}</Resource></>;
}
export function Catalog() {
  const state = useResource(signal => equipmentTypes('borrower', signal), []);
  const [search, setSearch] = useState(''), [category, setCategory] = useState(''), [page, setPage] = useState(1);
  return <><PageTitle eyebrow="DLAB catalog" title="Equipment" description="Find equipment and check availability for your borrowing dates."><Link className="button primary" to="/request/new">New request</Link></PageTitle><Resource state={state}>{types => {
    const filtered = types.filter(t => (!category || t.category === category) && (t.name + ' ' + t.description).toLowerCase().includes(search.toLowerCase()));
    return <><div className="toolbar"><Field label="Search equipment"><input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search by name or description"/></Field><Field label="Category"><select value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}><option value="">All categories</option>{[...new Set(types.map(t => t.category))].sort().map(c => <option key={c}>{c}</option>)}</select></Field></div>{filtered.length ? <div className="grid">{filtered.slice((page-1)*12,page*12).map(t => <article className="card" key={t._id}><EquipmentPhoto name={t.name}/><span className="category">{t.category}</span><h3>{t.name}</h3>{t.description?.trim().toLowerCase() !== t.name.trim().toLowerCase() && <p className="card-description">{t.description || 'No description provided.'}</p>}{t.specifications && Object.keys(t.specifications).length > 0 && <details><summary>Specifications</summary><pre>{JSON.stringify(t.specifications,null,2)}</pre></details>}<div className="actions"><Link className="button" to={'/request/new?equipment=' + t._id}>Request equipment</Link></div></article>)}</div> : <Empty>No equipment matches these filters.</Empty>}<Pager page={page} total={filtered.length} onChange={setPage}/></>;
  }}</Resource></>;
}
export function RequestWizard() {
  const state = useResource(signal => equipmentTypes('borrower', signal), []);
  const [params] = useSearchParams();
  return (
    <>
      <PageTitle eyebrow="Borrow equipment" title="New request"
        description="Choose your pickup and return dates to see what you can borrow." />
      <Resource state={state}>{types => <Wizard key={params.get('equipment')} types={types} />}</Resource>
    </>
  );
}

export function Wizard({ types }) {
  const [params] = useSearchParams();
  const preferred = types.find(type => type._id === params.get('equipment'));
  const [items, setItems] = useState(preferred ? [{ equipmentTypeId: preferred._id, quantity: 1 }] : []);
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState('');
  const [startDate, setStart] = useState('');
  const [endDate, setEnd] = useState('');
  const [availability, setAvailability] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState(null);
  const [uncertain, setUncertain] = useState(false);
  const datesValid = validDates(startDate, endDate);
  const itemsReady = availability && validItems(items) &&
    items.every(item => item.quantity <= availability.get(item.equipmentTypeId));
  const filteredTypes = types.filter(type =>
    (type.name + ' ' + type.category).toLowerCase().includes(search.trim().toLowerCase()));
  const name = id => types.find(type => type._id === id)?.name || id;

  function goTo(nextStep) {
    setError(null);
    setConfirmed(false);
    setStep(nextStep);
  }

  function changeDate(setValue, value) {
    setValue(value);
    setAvailability(null);
    setError(null);
  }

  async function checkAvailability(event) {
    event.preventDefault();
    if (busy || !datesValid) return;
    setBusy(true);
    setError(null);
    try {
      const counts = new Map();
      const dates = query({ startDate, endDate });
      // The API checks one equipment type at a time.
      for (const type of types) {
        try {
          const { availableCount } = await api('/equipment-types/' + type._id + '/availability' + dates);
          counts.set(type._id, availableCount);
        } catch (error) {
          if (error.status !== 404) throw error;
          counts.set(type._id, 0);
        }
      }
      setAvailability(counts);
      setSearch('');
      goTo(1);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || uncertain || !confirmed || !itemsReady || !datesValid) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api('/requests', { method: 'POST', body: { items, startDate, endDate } }));
    } catch (error) {
      setError(error);
      if (!error.status || error.status >= 500) setUncertain(true);
    } finally {
      setBusy(false);
    }
  }

  if (result) return (
    <div className="panel">
      <p className="eyebrow">Request submitted</p>
      <h2>Ready for staff review</h2>
      <p>Your equipment is reserved only after approval.</p>
      <p className="id">Request {result._id}</p>
      <Link className="button primary" to={'/my-requests/' + result._id}>View request</Link>
    </div>
  );

  return (
    <>
      <ol className="steps">
        {['Dates', 'Equipment', 'Review'].map((label, index) =>
          <li key={label} aria-current={step === index ? 'step' : undefined}>{index + 1}. {label}</li>)}
      </ol>
      <div className={step !== 2 ? 'split' : undefined}>
        <section className="panel">
          <h2>{['Choose borrowing dates', 'Choose equipment', 'Review your request'][step]}</h2>
          <ErrorMessage error={error} />
          {step === 0 && (
            <form onSubmit={checkAvailability}>
              <p className="muted">Availability includes both your pickup and return dates.</p>
              <div className="form-grid">
                <Field label="Pickup date">
                  <input type="date" required disabled={busy} value={startDate}
                    onChange={event => changeDate(setStart, event.target.value)} />
                </Field>
                <Field label="Return date">
                  <input type="date" required disabled={busy} min={startDate || undefined} value={endDate}
                    onChange={event => changeDate(setEnd, event.target.value)} />
                </Field>
              </div>
              {startDate && endDate && !datesValid &&
                <ErrorMessage error="Choose a return date on or after the pickup date." />}
              <div className="actions">
                <Link className="button" to="/catalog">Back to catalog</Link>
                <button className="primary" disabled={busy || !datesValid}>Show equipment</button>
                {busy && <span role="status">Checking availability…</span>}
              </div>
            </form>
          )}
          {step === 1 && (
            <>
              <p className="muted">Showing availability for {startDate} through {endDate}.</p>
              {![...availability.values()].some(count => count > 0) &&
                <p className="notice">No equipment is available for these dates. Choose different dates to try again.</p>}
              <Field label="Find equipment">
                <input type="search" value={search} onChange={event => setSearch(event.target.value)}
                  placeholder="Search by name or category" />
              </Field>
              {filteredTypes.map(type => {
                const item = items.find(item => item.equipmentTypeId === type._id);
                const count = availability.get(type._id);
                const invalidQuantity = item && (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > count);
                return (
                  <div className="select-item" key={type._id}>
                    <input id={'select-' + type._id} type="checkbox" checked={Boolean(item)}
                      disabled={!item && count === 0} aria-label={'Select ' + type.name} aria-describedby={'stock-' + type._id}
                      onChange={event => setItems(event.target.checked
                        ? [...items, { equipmentTypeId: type._id, quantity: 1 }]
                        : items.filter(item => item.equipmentTypeId !== type._id))} />
                    <div>
                      <h3><label htmlFor={'select-' + type._id}>{type.name}</label></h3>
                      <p className="muted">{type.category}</p>
                      <p id={'stock-' + type._id}>{count > 0 ? count + ' available' : 'Unavailable for these dates'}</p>
                    </div>
                    {item && count > 0 && (
                      <Field label={'Quantity for ' + type.name}
                        hint={invalidQuantity ? 'Enter a whole number from 1 to ' + count + '.' : undefined}>
                        <input type="number" min="1" max={Math.min(count, 2147483647)} step="1"
                          value={Number.isNaN(item.quantity) ? '' : item.quantity}
                          aria-invalid={Boolean(invalidQuantity)}
                          onChange={event => {
                            const quantity = event.target.valueAsNumber;
                            setItems(items.map(entry => entry === item ? { ...entry, quantity } : entry));
                          }} />
                      </Field>
                    )}
                    {item && count === 0 && <p className="muted">Remove this item or change dates to continue.</p>}
                  </div>
                );
              })}
              {!filteredTypes.length && <Empty title={types.length ? 'No matching equipment' : 'No equipment in the catalog'} />}
              <div className="actions">
                <button onClick={() => goTo(0)}>Change dates</button>
                <button className="primary" disabled={!itemsReady} onClick={() => goTo(2)}>Review request</button>
              </div>
            </>
          )}
          {step === 2 && (
            <form onSubmit={submit}>
              <dl className="details">
                <div><dt>Pickup date</dt><dd>{startDate}</dd></div>
                <div><dt>Return date</dt><dd>{endDate}</dd></div>
              </dl>
              <ul className="review-list">
                {items.map(item => <li key={item.equipmentTypeId}>
                  <span>{name(item.equipmentTypeId)}</span><strong>{item.quantity}</strong>
                </li>)}
              </ul>
              <p className="notice">Availability can change until DLAB staff approve your request and reserve the equipment.</p>
              <label className="checkline">
                <input type="checkbox" checked={confirmed} disabled={busy || uncertain}
                  onChange={event => setConfirmed(event.target.checked)} />
                I have reviewed the equipment and dates.
              </label>
              {uncertain && <p className="notice">We could not confirm whether this request was saved. <Link to="/my-requests">Check My requests</Link> before creating another request.</p>}
              <div className="actions">
                <button type="button" disabled={busy || uncertain} onClick={() => goTo(1)}>Back to equipment</button>
                <button className="primary" disabled={busy || !confirmed || uncertain}>
                  {busy ? 'Submitting…' : 'Submit request'}
                </button>
              </div>
            </form>
          )}
        </section>
        {step !== 2 && (
          <aside className="panel">
            <h2>Your selection</h2>
            {items.length ? <ul className="review-list">
              {items.map(item => <li key={item.equipmentTypeId}>
                <span>{name(item.equipmentTypeId)}</span>
                <span>{Number.isNaN(item.quantity) ? '–' : '× ' + item.quantity}</span>
              </li>)}
            </ul> : <p className="muted">Select equipment after checking your dates.</p>}
          </aside>
        )}
      </div>
    </>
  );
}
