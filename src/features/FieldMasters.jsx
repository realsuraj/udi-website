import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { request } from '../core/api.js';
import './field-trackers.css';

const endpoint = '/admin/trackers/visibility/masters';

export default function FieldMasters({user}) {
  const [brands,setBrands] = useState(null);
  const [name,setName] = useState('');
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

  async function save(brand,remove=false) {
    if (remove && !window.confirm(`Delete ${brand} from the master list?`)) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const data = await request(endpoint,remove?'DELETE':'POST',{type:'brand',name:brand});
      setBrands(data.brands);
      if (!remove) { setName(''); setSearch(''); }
      setMessage(`${brand} ${remove?'removed':'added'}.`);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  const visible = (brands ?? []).filter(brand => brand.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="ft brand-master">
    <div className="ft-top"><h1>Brand Master</h1></div>
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {brands === null ? (error ? <button onClick={()=>setAttempt(value=>value+1)}>Retry</button> : <p role="status">Loading brands…</p>) : <>
      <form className="brand-master-form" onSubmit={event=>{event.preventDefault();save(name.trim());}}>
        <label>Brand name<input required maxLength={120} value={name} onChange={event=>setName(event.target.value)} placeholder="Enter brand name" disabled={busy}/></label>
        <button className="blue" disabled={busy||!name.trim()}><Plus/>Add brand</button>
      </form>
      <div className="ft-tools"><label>Search brands<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Find brand"/></label><span className="ft-count">{visible.length} brands</span></div>
      <div className="ft-scroll"><table><thead><tr><th>Brand name</th>{user.role==='SUPER_ADMIN'&&<th>Actions</th>}</tr></thead>
        <tbody>{visible.map(brand=><tr key={brand}><td>{brand}</td>{user.role==='SUPER_ADMIN'&&<td><button type="button" disabled={busy} aria-label={`Delete ${brand}`} onClick={()=>save(brand,true)}><Trash2 size={16}/></button></td>}</tr>)}</tbody></table>
        {!visible.length&&<p className="brand-master-empty">No matching brands.</p>}
      </div>
    </>}
  </section>;
}