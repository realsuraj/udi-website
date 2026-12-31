import React, { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { request } from '../../../core/http/httpClient.js';
import '../trackers/field-trackers.css';

const endpoint = '/admin/trackers/visibility/masters';

export default function FieldMasters({user}) {
  const [brands,setBrands] = useState(null);
  const [name,setName] = useState('');
  const [editingBrand,setEditingBrand] = useState(null);
  const [search,setSearch] = useState('');
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [attempt,setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    request(endpoint,'GET',undefined,true,{signal:controller.signal})
      .then(data => { if (!controller.signal.aborted) setBrands(data.brands); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  },[attempt]);

  async function save(brand,action='add',previousName=null) {
    if (action==='delete' && !window.confirm(`Delete ${brand} from the master list?`)) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const method=action==='delete'?'DELETE':action==='edit'?'PUT':'POST';
      const data = await request(endpoint,method,{type:'brand',name:brand,...(action==='edit'?{previousName}:{})});
      setBrands(data.brands);
      setName(''); setEditingBrand(null);
      if (action!=='delete') setSearch('');
      setMessage(action==='delete'?`${brand} removed.`:action==='edit'?`${previousName} updated to ${brand}.`:`${brand} added.`);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  function cancelEdit() { setName(''); setEditingBrand(null); setError(''); }

  const visible = (brands ?? []).filter(brand => brand.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="ft brand-master">
    <div className="ft-top"><h1>Brand Master</h1></div>
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {brands === null ? (error ? <button onClick={()=>setAttempt(value=>value+1)}>Retry</button> : <p role="status">Loading brands…</p>) : <>
      <form className="brand-master-form" onSubmit={event=>{event.preventDefault();save(name.trim(),editingBrand===null?'add':'edit',editingBrand);}}>
        <label>Brand name<input required maxLength={120} value={name} onChange={event=>setName(event.target.value)} placeholder="Enter brand name" disabled={busy}/></label>
        <button className="blue" disabled={busy||!name.trim()}>{editingBrand===null?<><Plus/>Add brand</>:<><Check/>Save changes</>}</button>
        {editingBrand!==null&&<button type="button" disabled={busy} onClick={cancelEdit}><X/>Cancel</button>}
      </form>
      <div className="ft-tools"><label>Search brands<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Find brand"/></label><span className="ft-count">{visible.length} brands</span></div>
      <div className="ft-scroll"><table><thead><tr><th>Brand name</th>{user.role==='SUPER_ADMIN'&&<th>Actions</th>}</tr></thead>
        <tbody>{visible.map(brand=><tr key={brand}><td>{brand}</td>{user.role==='SUPER_ADMIN'&&<td className="brand-master-actions"><button type="button" disabled={busy} aria-label={`Edit ${brand}`} onClick={()=>{setEditingBrand(brand);setName(brand);setError('');setMessage('');}}><Pencil size={16}/></button><button type="button" disabled={busy} aria-label={`Delete ${brand}`} onClick={()=>save(brand,'delete')}><Trash2 size={16}/></button></td>}</tr>)}</tbody></table>
        {!visible.length&&<p className="brand-master-empty">No matching brands.</p>}
      </div>
    </>}
  </section>;
}
