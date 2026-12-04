import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../src/App.jsx';
import { Wizard } from '../src/borrower.jsx';
const typeA={_id:'a'.repeat(24),name:'Camera',category:'Imaging',isActive:true};
const typeB={_id:'b'.repeat(24),name:'Microphone',category:'Audio',isActive:true};
const json=(data,status=200)=>({ok:status<400,status,json:async()=>data});
beforeEach(()=>{
  vi.stubGlobal('scrollTo',vi.fn());
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  HTMLDialogElement.prototype.close=function(){this.open=false;};
});
it('lets borrowers browse the catalog before checking which items they can select', async () => {
  const user = userEvent.setup();
  const arduino = { ...typeA, name: 'Arduino Uno R3' };
  const fetch = vi.fn(async url => {
    if (url === '/api/auth/me') return json({ _id: 'd'.repeat(24), name: 'Test borrower', role: 'borrower' });
    if (url.includes('/availability')) return json({ availableCount: url.includes(typeA._id) ? 2 : 0 });
    if (url.startsWith('/api/equipment-types?')) return json({ items: [arduino, typeB], limit: 100, offset: 0 });
    throw new Error('Unexpected URL ' + url);
  });
  vi.stubGlobal('fetch', fetch);
  render(<MemoryRouter initialEntries={['/catalog']}><App /></MemoryRouter>);

  expect(await screen.findByRole('heading', { name: 'Arduino Uno R3' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Microphone' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Request equipment' })).not.toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => url.includes('/availability'))).toBe(false);

  await user.click(screen.getByRole('link', { name: 'Choose borrowing dates' }));
  await user.type(await screen.findByLabelText('Pickup date'), '2026-12-20');
  await user.type(screen.getByLabelText('Return date'), '2026-12-22');
  expect(screen.queryByLabelText('Select Arduino Uno R3')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Your selection' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Show equipment' }));
  expect(await screen.findByLabelText('Select Arduino Uno R3')).not.toBeChecked();
  expect(screen.getByRole('img', { name: /Arduino Uno R3/ })).toHaveAttribute('src', '/photos/arduino-uno-r3.jpg');
  expect(screen.queryByLabelText('Select Microphone')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Your selection' })).not.toBeInTheDocument();
  await user.click(screen.getByLabelText('Select Arduino Uno R3'));
  expect(screen.getByRole('heading', { name: 'Your selection' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Change dates' }));
  expect(screen.queryByRole('heading', { name: 'Your selection' })).not.toBeInTheDocument();
});

it('shows availability after dates and submits a multi-item request with the existing API fields', async () => {
  const user = userEvent.setup();
  const fetch = vi.fn(async (url, options) => {
    if (url.includes('/availability')) return json({ availableCount: url.includes(typeA._id) ? 4 : 1 });
    if (url === '/api/requests' && options.method === 'POST') return json({ _id: 'c'.repeat(24), status: 'pending' }, 201);
    throw new Error('Unexpected URL ' + url);
  });
  vi.stubGlobal('fetch', fetch);
  render(<MemoryRouter><Wizard types={[typeA, typeB]} /></MemoryRouter>);
  expect(screen.queryByLabelText('Select Camera')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Show equipment' })).toBeDisabled();
  expect(fetch).not.toHaveBeenCalled();

  await user.type(screen.getByLabelText('Pickup date'), '2026-12-20');
  await user.type(screen.getByLabelText('Return date'), '2026-12-22');
  await user.click(screen.getByRole('button', { name: 'Show equipment' }));
  await screen.findByText('4 available');
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([typeA, typeB].map(type =>
    '/api/equipment-types/' + type._id + '/availability?startDate=2026-12-20&endDate=2026-12-22'));
  await user.click(screen.getByLabelText('Select Camera'));
  await user.click(screen.getByLabelText('Select Microphone'));
  const quantity = screen.getByLabelText('Quantity for Camera');
  await user.clear(quantity);
  await user.type(quantity, '5');
  expect(screen.getByText('Enter a whole number from 1 to 4.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Review request' })).toBeDisabled();
  await user.clear(quantity);
  await user.type(quantity, '2');
  await user.click(screen.getByRole('button', { name: 'Review request' }));
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Submit request' }));
  await screen.findByText('Ready for staff review');
  const submission = fetch.mock.calls.find(([url, options]) => url === '/api/requests' && options.method === 'POST');
  expect(JSON.parse(submission[1].body)).toEqual({
    items: [{ equipmentTypeId: typeA._id, quantity: 2 }, { equipmentTypeId: typeB._id, quantity: 1 }],
    startDate: '2026-12-20', endDate: '2026-12-22'
  });
});

it('keeps the equipment selection and flags it if revised dates make it unavailable', async () => {
  const user = userEvent.setup();
  const fetch = vi.fn(async url => json({
    availableCount: url.includes(typeA._id) && url.includes('endDate=2026-12-23') ? 0 : 1
  }));
  vi.stubGlobal('fetch', fetch);
  render(<MemoryRouter><Wizard types={[typeA, typeB]} /></MemoryRouter>);
  await user.type(screen.getByLabelText('Pickup date'), '2026-12-20');
  await user.type(screen.getByLabelText('Return date'), '2026-12-20');
  await user.click(screen.getByRole('button', { name: 'Show equipment' }));
  await user.click(await screen.findByLabelText('Select Camera'));
  expect(screen.getByLabelText('Select Camera')).toBeChecked();

  await user.click(screen.getByRole('button', { name: 'Change dates' }));
  await user.clear(screen.getByLabelText('Return date'));
  await user.type(screen.getByLabelText('Return date'), '2026-12-23');
  await user.click(screen.getByRole('button', { name: 'Show equipment' }));
  await screen.findByText('Unavailable for these dates');
  expect(screen.getByRole('button', { name: 'Review request' })).toBeDisabled();
  await user.click(screen.getByLabelText('Select Camera'));
  expect(screen.queryByLabelText('Select Camera')).not.toBeInTheDocument();
  await user.click(screen.getByLabelText('Select Microphone'));
  expect(screen.getByRole('button', { name: 'Review request' })).toBeEnabled();
});

it('keeps the dates and allows retry if availability fails to load', async () => {
  const user = userEvent.setup();
  const fetch = vi.fn().mockResolvedValueOnce(json({ error: { message: 'Temporarily unavailable' } }, 503))
    .mockResolvedValueOnce(json({ availableCount: 0 }));
  vi.stubGlobal('fetch', fetch);
  render(<MemoryRouter><Wizard types={[typeA]} /></MemoryRouter>);
  await user.type(screen.getByLabelText('Pickup date'), '2026-12-22');
  await user.type(screen.getByLabelText('Return date'), '2026-12-20');
  expect(screen.getByRole('button', { name: 'Show equipment' })).toBeDisabled();
  expect(fetch).not.toHaveBeenCalled();
  await user.clear(screen.getByLabelText('Return date'));
  await user.type(screen.getByLabelText('Return date'), '2026-12-22');
  await user.click(screen.getByRole('button', { name: 'Show equipment' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Temporarily unavailable');
  expect(screen.getByLabelText('Return date')).toHaveValue('2026-12-22');
  await user.click(screen.getByRole('button', { name: 'Show equipment' }));
  expect(await screen.findByText(/No equipment is available for these dates/)).toBeInTheDocument();
  expect(screen.queryByLabelText('Select Camera')).not.toBeInTheDocument();
});

it('redirects borrowers away from admin routes without calling restricted APIs',async()=>{
  const fetch=vi.fn(async url=>{
    if(url==='/api/auth/me')return json({_id:'d'.repeat(24),name:'Test borrower',role:'borrower'});
    return json({items:[],limit:100,offset:0});
  });vi.stubGlobal('fetch',fetch);
  render(<MemoryRouter initialEntries={['/users']}><App/></MemoryRouter>);
  await screen.findByText('Welcome, Test borrower');
  expect(fetch.mock.calls.some(([url])=>url.startsWith('/api/users'))).toBe(false);
  expect(screen.queryByRole('link',{name:'Users'})).not.toBeInTheDocument();
});
it('sends logged-out users to sign-in instead of exposing protected data',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(json({error:{message:'Authentication required'}},401)));
  render(<MemoryRouter initialEntries={['/requests']}><App/></MemoryRouter>);
  await screen.findByRole('heading',{name:'Sign in'});
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});
it('retains a staff action conflict and does not send a body to approve',async()=>{
  const id='c'.repeat(24),user=userEvent.setup();
  const fetch=vi.fn(async(url,options)=>{
    if(url==='/api/auth/me')return json({_id:'d'.repeat(24),name:'Test staff',role:'staff'});
    if(url.endsWith('/approve'))return json({error:{message:'Insufficient available equipment'}},409);
    const items=url.startsWith('/api/requests?')?[{_id:id,borrowerId:'e'.repeat(24),status:'pending',items:[{equipmentTypeId:typeA._id,quantity:1}],startDate:'2026-12-20',endDate:'2026-12-22',requestedAt:'2026-12-01'}]:url.startsWith('/api/equipment-types') && !url.includes('isActive=false')?[typeA]:[];
    return json({items,limit:100,offset:0});
  });vi.stubGlobal('fetch',fetch);
  render(<MemoryRouter initialEntries={['/requests/'+id]}><App/></MemoryRouter>);
  await user.click(await screen.findByRole('button',{name:'Approve'}));
  await user.click(screen.getByRole('button',{name:'Confirm approve'}));
  await screen.findByRole('alert');
  expect(screen.getByText('Insufficient available equipment')).toBeInTheDocument();
  const call=fetch.mock.calls.find(([url])=>url.endsWith('/approve'));expect(call[1]).not.toHaveProperty('body');
});

it('sends only the supported inventory patch fields',async()=>{
  const user=userEvent.setup(),unit={_id:'f'.repeat(24),equipmentTypeId:typeA._id,assetTag:'TEST-UNIT',condition:'good',serviceStatus:'active',location:'Test shelf',serialNumber:'TEST-SERIAL'};
  const fetch=vi.fn(async(url,options)=>{
    if(url==='/api/auth/me')return json({_id:'d'.repeat(24),name:'Test staff',role:'staff'});
    if(options.method==='PATCH')return json(unit);
    const items=url.startsWith('/api/equipment-units')?[unit]:url.includes('isActive=true')?[typeA]:[];
    return json({items,limit:100,offset:0});
  });vi.stubGlobal('fetch',fetch);
  render(<MemoryRouter initialEntries={['/inventory']}><App/></MemoryRouter>);
  await user.click(await screen.findByRole('button',{name:'Edit'}));
  await user.selectOptions(screen.getByLabelText('Service status'),'maintenance');
  await user.click(screen.getByRole('button',{name:'Save changes'}));
  await waitFor(()=>expect(fetch.mock.calls.some(([,o])=>o.method==='PATCH')).toBe(true));
  expect(JSON.parse(fetch.mock.calls.find(([,o])=>o.method==='PATCH')[1].body)).toEqual({condition:'good',serviceStatus:'maintenance',serialNumber:'TEST-SERIAL',location:'Test shelf'});
});
it('creates users without persisting passwords in browser storage',async()=>{
  const user=userEvent.setup();
  const fetch=vi.fn(async(url,options)=>{
    if(url==='/api/auth/me')return json({_id:'d'.repeat(24),name:'Test admin',role:'admin'});
    if(options.method==='POST')return json({_id:'e'.repeat(24)},201);
    return json({items:[],limit:100,offset:0});
  });vi.stubGlobal('fetch',fetch);
  render(<MemoryRouter initialEntries={['/users']}><App/></MemoryRouter>);
  await user.click(await screen.findByRole('button',{name:'Add user'}));
  await user.type(screen.getByLabelText('Name',{exact:true}),'New fixture');
  await user.type(screen.getByLabelText('Email',{exact:true}),'fixture@example.test');
  await user.type(screen.getByLabelText('Initial password'),'Test-only password 42');
  await user.selectOptions(screen.getByLabelText('Role',{selector:'dialog select'}),'staff');
  await user.click(screen.getByRole('button',{name:'Create',exact:true}));
  await waitFor(()=>expect(fetch.mock.calls.some(([url,o])=>url==='/api/users' && o.method==='POST')).toBe(true));
  expect(JSON.parse(fetch.mock.calls.find(([url,o])=>url==='/api/users' && o.method==='POST')[1].body)).toEqual({name:'New fixture',email:'fixture@example.test',password:'Test-only password 42',role:'staff',isActive:true});
  expect(localStorage.length).toBe(0);expect(sessionStorage.length).toBe(0);
});
it('returns only units belonging to the selected request',async()=>{
  const id='c'.repeat(24),unitId='f'.repeat(24),user=userEvent.setup();
  const fetch=vi.fn(async(url,options)=>{
    if(url==='/api/auth/me')return json({_id:'d'.repeat(24),name:'Test staff',role:'staff'});
    if(url.endsWith('/return'))return json({_id:id,status:'returned'});
    const items=url.startsWith('/api/requests?')?[{_id:id,borrowerId:'e'.repeat(24),status:'checked_out',items:[{equipmentTypeId:typeA._id,quantity:1}],startDate:'2026-12-20',endDate:'2026-12-22',requestedAt:'2026-12-01'}]:url.startsWith('/api/equipment-units')?[{_id:unitId,assetTag:'TEST-UNIT',condition:'good',activeCheckoutRequestId:id},{_id:'1'.repeat(24),assetTag:'OTHER-UNIT',condition:'good',activeCheckoutRequestId:'2'.repeat(24)}]:url.includes('isActive=true')?[typeA]:[];
    return json({items,limit:100,offset:0});
  });vi.stubGlobal('fetch',fetch);
  render(<MemoryRouter initialEntries={['/requests/'+id]}><App/></MemoryRouter>);
  await user.click(await screen.findByRole('button',{name:'Return',exact:true}));
  expect(screen.queryByLabelText('Condition · OTHER-UNIT')).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Condition · TEST-UNIT'),'fair');
  await user.type(screen.getByLabelText('Return notes'),'Checked on return');
  await user.click(screen.getByRole('button',{name:'Confirm return'}));
  await waitFor(()=>expect(fetch.mock.calls.some(([url])=>url.endsWith('/return'))).toBe(true));
  expect(JSON.parse(fetch.mock.calls.find(([url])=>url.endsWith('/return'))[1].body)).toEqual({returnNotes:'Checked on return',units:[{equipmentUnitId:unitId,condition:'fair'}]});
});
it('applies audit filters through the supported API query',async()=>{
  const user=userEvent.setup(),fetch=vi.fn(async url=>{
    if(url==='/api/auth/me')return json({_id:'d'.repeat(24),name:'Test admin',role:'admin'});
    return json({items:[],limit:25,offset:0});
  });vi.stubGlobal('fetch',fetch);
  render(<MemoryRouter initialEntries={['/audit']}><App/></MemoryRouter>);
  await screen.findByRole('heading',{name:'Audit log'});
  await user.selectOptions(screen.getByLabelText('Entity',{exact:true}),'borrowRequests');
  await user.type(screen.getByLabelText('Actor ID'),'d'.repeat(24));
  await user.click(screen.getByRole('button',{name:'Apply filters'}));
  await waitFor(()=>expect(fetch.mock.calls.some(([url])=>url.includes('entityType=borrowRequests') && url.includes('actorId='+'d'.repeat(24)))).toBe(true));
});
