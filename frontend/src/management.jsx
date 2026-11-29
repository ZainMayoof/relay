import { useState } from 'react';
import { useAuth } from './auth.jsx';
import { allPages, api, equipmentTypes } from './api.js';
import { conditions, label, roles, serviceStatuses } from './domain.js';
import { Empty, ErrorMessage, Field, Modal, PageTitle, Pager, Resource, useResource } from './ui.jsx';
export function Management({ kind }) {
  const {user}=useAuth();
  const state=useResource(async signal=>{
    const types=await equipmentTypes(user.role,signal);
    const rows=kind==='type'?types:await allPages(kind==='unit'?'/equipment-units':'/users',{},signal);
    return {types,rows};
  },[kind,user.role]);
  const [search,setSearch]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(1),[editing,setEditing]=useState(null);
  const title=kind==='type'?'Equipment':kind==='unit'?'Inventory':'Users';
  const noun=kind==='type'?'equipment type':kind==='unit'?'unit':'user';
  return <><PageTitle eyebrow="Management" title={title} description={kind==='type'?'Manage the equipment catalog.':kind==='unit'?'Manage physical units, condition, and service status.':'Manage account access and roles.'}><button onClick={state.reload}>Refresh</button><button className="primary" onClick={()=>setEditing({})}>Add {noun}</button></PageTitle><Resource state={state}>{({types,rows})=>{
    const filtered=rows.filter(r=>{
      const haystack=kind==='unit'?[r.assetTag,r.serialNumber,r.location,types.find(t=>t._id===r.equipmentTypeId)?.name]:kind==='user'?[r.name,r.emailNormalized]:[r.name,r.category];
      return haystack.join(' ').toLowerCase().includes(search.toLowerCase()) && (!filter || (kind==='unit'?r.serviceStatus===filter:kind==='user'?r.role===filter:String(r.isActive)===filter));
    });
    const currentPage=Math.min(page,Math.max(1,Math.ceil(filtered.length/12)));
    return <><div className="toolbar"><Field label={'Search '+title.toLowerCase()}><input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></Field><Field label={kind==='user'?'Role':'Status'}><select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}><option value="">All</option>{(kind==='unit'?serviceStatuses:kind==='user'?roles:['true','false']).map(v=><option key={v} value={v}>{kind==='type'?(v==='true'?'Active':'Inactive'):label(v)}</option>)}</select></Field></div>{filtered.length?<div className="table-wrap"><table><thead><tr>{(kind==='type'?['Name','Category','Status']:kind==='unit'?['Asset tag','Equipment','Condition','Service status','Location']:['Name','Email','Role','Status']).map(h=><th key={h}>{h}</th>)}<th>Action</th></tr></thead><tbody>{filtered.slice((currentPage-1)*12,currentPage*12).map(r=><tr key={r._id}>{kind==='type'?<><td>{r.name}</td><td>{r.category}</td><td>{r.isActive?'Active':'Inactive'}</td></>:kind==='unit'?<><td>{r.assetTag}<small>{r.serialNumber}</small></td><td>{types.find(t=>t._id===r.equipmentTypeId)?.name || r.equipmentTypeId}</td><td>{label(r.condition)}</td><td>{label(r.serviceStatus)}{r.activeCheckoutRequestId && <small>Checked out</small>}</td><td>{r.location || '—'}</td></>:<><td>{r.name}</td><td>{r.emailNormalized}</td><td>{label(r.role)}</td><td>{r.isActive?'Active':'Inactive'}</td></>}<td><button onClick={()=>setEditing(r)}>Edit</button></td></tr>)}</tbody></table></div>:<Empty/>}<Pager page={currentPage} total={filtered.length} onChange={setPage}/>{editing && (kind==='user' && editing._id?<EditUser record={editing} self={user._id===editing._id} onClose={()=>setEditing(null)} onDone={()=>{setEditing(null);state.reload();}}/>:<RecordForm kind={kind} record={editing} types={types} onClose={()=>setEditing(null)} onDone={()=>{setEditing(null);state.reload();}}/>)}</>;
  }}</Resource></>;
}
function RecordForm({kind,record,types,onClose,onDone}) {
  const existing=!!record._id;
  const [busy,setBusy]=useState(false),[error,setError]=useState(null),[uncertain,setUncertain]=useState(false);
  async function submit(e) {
    e.preventDefault();if(busy || uncertain)return;setError(null);
    const form=new FormData(e.currentTarget);
    let body;
    try{
      if(kind==='type'){
        const specifications=JSON.parse(form.get('specifications') || '{}');
        if(!specifications || Array.isArray(specifications) || typeof specifications!=='object')throw new Error('Specifications must be a JSON object.');
        body={name:form.get('name'),category:form.get('category'),description:form.get('description'),specifications,isActive:form.get('isActive')==='on'};
      }else if(kind==='unit'){
        body={condition:form.get('condition'),serviceStatus:form.get('serviceStatus'),serialNumber:form.get('serialNumber'),location:form.get('location'),...(!existing?{equipmentTypeId:form.get('equipmentTypeId'),assetTag:form.get('assetTag')}:{})};
      }else{
        const password=form.get('password');
        if(new TextEncoder().encode(password).length>1024)throw new Error('Password must be at most 1024 bytes.');
        body={name:form.get('name'),email:form.get('email'),password,role:form.get('role'),isActive:form.get('isActive')==='on'};
      }
      setBusy(true);
      await api((kind==='type'?'/equipment-types':kind==='unit'?'/equipment-units':'/users')+(existing?'/'+record._id:''),{method:existing?'PATCH':'POST',body});
      onDone();
    }catch(e){setError(e);if(busy || e.status===0 || e.status>=500)setUncertain(true);}finally{setBusy(false);}
  }
  return <Modal title={(existing?'Edit ':'Add ')+(kind==='type'?'equipment type':kind==='unit'?'unit':'user')} onClose={onClose} busy={busy}><form onSubmit={submit}>{kind==='type'?<><Field label="Name"><input name="name" required defaultValue={record.name}/></Field><Field label="Category"><input name="category" required list="categories" defaultValue={record.category}/><datalist id="categories">{[...new Set(types.map(t=>t.category))].map(c=><option key={c} value={c}/>)}</datalist></Field><Field label="Description"><textarea name="description" defaultValue={record.description}/></Field><Field label="Specifications (JSON object)" hint="Use an empty object if there are no specifications."><textarea name="specifications" defaultValue={JSON.stringify(record.specifications || {},null,2)}/></Field><Field label="Active"><input type="checkbox" name="isActive" defaultChecked={record.isActive ?? true}/></Field></>:kind==='unit'?<>{!existing && <><Field label="Equipment type"><select name="equipmentTypeId" required defaultValue=""><option value="" disabled>Select equipment</option>{types.map(t=><option key={t._id} value={t._id}>{t.name}{t.isActive?'':' (inactive)'}</option>)}</select></Field><Field label="Asset tag"><input name="assetTag" required/></Field></>}{existing && <p>Asset tag: <strong>{record.assetTag}</strong></p>}<div className="form-grid"><Field label="Condition"><select name="condition" defaultValue={record.condition || 'good'}>{conditions.map(c=><option key={c} value={c}>{label(c)}</option>)}</select></Field><Field label="Service status"><select name="serviceStatus" defaultValue={record.serviceStatus || 'active'}>{serviceStatuses.map(s=><option key={s} value={s}>{label(s)}</option>)}</select></Field></div><Field label="Serial number"><input name="serialNumber" defaultValue={record.serialNumber}/></Field><Field label="Location"><input name="location" defaultValue={record.location}/></Field><p className="help">Units with borrowing or audit history must be retained. Use Retired to remove a unit from service.</p></>:<><Field label="Name"><input name="name" required autoComplete="off"/></Field><Field label="Email"><input name="email" type="email" required autoComplete="off"/></Field><Field label="Initial password" hint="At least 12 characters."><input name="password" type="password" required minLength={12} autoComplete="new-password"/></Field><Field label="Role"><select name="role">{roles.map(r=><option key={r} value={r}>{label(r)}</option>)}</select></Field><Field label="Active"><input name="isActive" type="checkbox" defaultChecked/></Field></>}<ErrorMessage error={error}/>{uncertain && <p className="notice">The result could not be confirmed. Close this form and refresh the list before trying again.</p>}<div className="actions"><button type="button" disabled={busy} onClick={onClose}>Cancel</button><button className="primary" disabled={busy || uncertain}>{busy?'Saving…':existing?'Save changes':'Create'}</button></div></form></Modal>;
}
function EditUser({record,self,onClose,onDone}) {
  const {setUser}=useAuth();
  const [role,setRole]=useState(record.role),[active,setActive]=useState(record.isActive),[mode,setMode]=useState('role'),[busy,setBusy]=useState(false),[error,setError]=useState(null);
  async function submit(e){
    e.preventDefault();setBusy(true);setError(null);
    try{await api('/users/'+record._id+'/'+mode,{method:'PATCH',body:mode==='role'?{role}:{isActive:active}});if(self)setUser(null);onDone();}catch(e){setError(e);}finally{setBusy(false);}
  }
  return <Modal title={'Edit '+record.name} onClose={onClose} busy={busy}><form onSubmit={submit}><p className="muted">{record.emailNormalized}</p><Field label="Change"><select value={mode} onChange={e=>setMode(e.target.value)}><option value="role">Role</option><option value="status">Account status</option></select></Field>{mode==='role'?<Field label="Role"><select value={role} onChange={e=>setRole(e.target.value)}>{roles.map(r=><option key={r} value={r}>{label(r)}</option>)}</select></Field>:<Field label="Active"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/></Field>}<p className="notice">Saving revokes this user's sessions.{self?' You are changing your own account and will need to sign in again.':''}</p><ErrorMessage error={error}/><button className="primary" disabled={busy || (mode==='role'?role===record.role:active===record.isActive)}>{busy?'Saving…':'Save change'}</button></form></Modal>;
}
