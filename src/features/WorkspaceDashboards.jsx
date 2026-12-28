import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, RefreshCw, Layers, Boxes, FileText, ChartNoAxesCombined } from 'lucide-react';
import { financeApi, request } from '../core/api.js';
import { businessDateKey } from '../core/businessTime.js';
import { financeMonths } from './workspaceSummary.js';
import './workspace-dashboards.css';

const number = new Intl.NumberFormat('en-IN',{maximumFractionDigits:18}).format;
const compact = new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1}).format;
const dimensions = {brand:'Brand',city:'City',state:'State',region:'Region'};
const metrics = {value:'Total value',quantity:'Quantity',alt_quantity:'Alt. quantity',rows:'Rows'};

function useReport(year, group) {
  const [result,setResult]=useState(null);
  const [revision,setRevision]=useState(0);
  const key=[year,group,revision].join('/');
  useEffect(()=>{
    const controller = new AbortController();
    const {signal}=controller;
    const query = group
      ? financeApi.dashboard(new URLSearchParams({from:year+'-01-01',to:year+'-12-31',group}),signal)
      : Promise.all(['travel','visibility'].map(t=>request('/admin/trackers/'+t+'?year='+year,'GET',undefined,true,{signal})))
          .then(([travel,visibility])=>({travel,visibility}));
    query.then(data=>{if (!signal.aborted) setResult({key,data});})
      .catch(error=>{if (!signal.aborted) setResult({key,error:error.message});});
    return ()=>controller.abort();
  },[year,group,key]);
  return {...(result?.key===key?result:{}),refresh:()=>setRevision(v=>v+1)};
}

function Overview({title,year,setYear,report,controls,children}) {
  return <div className="ws-overview">
    <header className="pagehead"><h1>{title}</h1><div className="ws-actions">
      {controls}
      <div className="ws-year"><button aria-label="Previous year" disabled={year<=1900} onClick={()=>setYear(year-1)}><ChevronLeft/></button>
        <strong>{year}</strong><button aria-label="Next year" disabled={year>=9999} onClick={()=>setYear(year+1)}><ChevronRight/></button></div>
      <button className="plain" onClick={report.refresh}><RefreshCw/>Refresh</button>
    </div></header>
    {report.error?<p role="alert" className="error">{report.error}</p>:!report.data?<p role="status">Loading dashboard…</p>:children}
  </div>;
}

function Cards({items}) {
  return <div className="ws-cards">{items.map(([label,value,Icon])=><div className="panel" key={label}>
    <span>{label}<Icon size={20}/></span><strong>{number(value)}</strong>
  </div>)}</div>;
}

function Trend({rows,series}) {
  const values = rows.flatMap(r=>Object.keys(series).map(k=>Number(r[k]??0)));
  const top = Math.max(0,...values), bottom = Math.min(0,...values);
  const span=top-bottom||1;
  const baseline=-bottom/span*100;
  return <div className="ws-plot">
    <div className="ws-key">{Object.values(series).map((label,i)=><span key={label}><i className={'ws-s'+i}/>{label}</span>)}</div>
    <div className="ws-months">{rows.map(row=>{
      const detail=Object.entries(series).map(([k,label])=>label+' '+number(row[k]??0)).join(' · ');
      return <div key={row.month} className="ws-month" tabIndex={0} title={row.month+' · '+detail} aria-label={row.month+' · '+detail}>
        <div className="ws-bars"><div className="ws-zero" style={{bottom:baseline+'%'}}/>
          {Object.keys(series).map((k,i)=>{
            const v=Number(row[k]??0);
            return <div className="ws-track" key={k}><div className={v<0?'ws-minus':'ws-s'+i} style={{
              height:Math.abs(v)/span*100+'%',bottom:baseline+Math.min(v,0)/span*100+'%'}}>
              {v!==0 && <small className={v<0?'below':''}>{compact(v)}</small>}
            </div></div>;
          })}
        </div><span>{row.month}</span>
      </div>;
    })}</div>
  </div>;
}

export function FinanceDashboard() {
  const [year,setYear]=useState(()=>Number(businessDateKey().slice(0,4)));
  const [group,setGroup]=useState('brand');
  const [metric,setMetric]=useState('value');
  const report=useReport(year,group);
  const data=report.data;
  const icons=[ChartNoAxesCombined,Boxes,Layers,FileText];
  const peak=Math.max(0,...(data?.breakdown||[]).map(row=>Math.abs(Number(row.value))));
  return <Overview title="Finance dashboard" year={year} setYear={setYear} report={report}
    controls={<a href="#finance">Reports &amp; imports <ArrowUpRight/></a>}>
    {data && <>
      <Cards items={Object.entries(metrics).map(([k,label],i)=>[label,data.totals[k]??0,icons[i]])}/>
      {!Number(data.totals.rows) && <div className="ws-empty">No finance records for {year}. Choose another year or <a href="#finance">import a file</a>.</div>}
      <section className="panel"><header><h2>Monthly activity</h2>
        <select aria-label="Chart metric" value={metric} onChange={e=>setMetric(e.target.value)}>
          {Object.entries(metrics).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></header>
        <Trend rows={financeMonths(data.months,year)} series={{[metric]:metrics[metric]}}/>
      </section>
      <section className="panel"><header><h2>Top 20 by value</h2>
        <select aria-label="Rank by" value={group} onChange={e=>setGroup(e.target.value)}>
          {Object.entries(dimensions).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></header>
        {data.breakdown.length?data.breakdown.map(row=><div key={row.label} className="ws-rank">
          <span>{row.label||'Unspecified'}</span><div><i className={Number(row.value)<0?'ws-minus':'ws-s0'}
            style={{width:(peak?Math.abs(Number(row.value))/peak*100:0)+'%'}}/></div><b>{number(row.value)}</b>
        </div>):<p>No {dimensions[group].toLowerCase()} totals for this year.</p>}
      </section>
    </>}
  </Overview>;
}

export { default as FieldOpsDashboard } from './FieldOpsDashboard.jsx';
