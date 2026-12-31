import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { repository, request } from '../../../core/http/httpClient.js';
import { offsetDate, rangeLength, todayKey } from '../dashboard/domain/dashboardAnalysis.js';
import { childProductsFirst } from '../products/domain/productPricing.js';
import DailyStockReconciliation from './DailyStockReconciliation.jsx';
import '../../../shared/charts/analytics-dashboard.css';
import './inventory-management.css';

const roles = { SUPER_ADMIN: 'Super admin', ADMIN: 'Admin', INVENTORY_MANAGER: 'Inventory manager', PROMOTER_MANAGER: 'Promoter manager', PROMOTER: 'Promoter' };
const number = new Intl.NumberFormat('en-IN').format;
const below = (balance, minimum) => minimum > 0 && balance <= BigInt(minimum);

export function stockRows(products, officeStock) {
  const office = new Map(officeStock.map(row => [`${row.productId}/${row.locationId}`, row]));
  return products.filter(product => product.status === 'Active').flatMap(product => (product.locationStocks || []).map(site => {
    const id = `${product.id}/${site.locationId}`;
    const { boxes = 0, pcs = 0 } = office.get(id) || {};
    const backOffice = BigInt(boxes) * BigInt(product.unitsPerBox || 0) + BigInt(pcs);
    const kiosk = site.recorded === false ? null : BigInt(site.stock);
    const total = kiosk == null ? null : backOffice + kiosk;
    const officeAvailable = product.unitsPerBox > 0 || product.role === 'CHILD';
    const kioskMinimum = site.minimumOverrides?.minimumStock ?? product.minimumStock;
    const officeMinimum = site.minimumOverrides?.backOfficeMinimumStock ?? product.backOfficeMinimumStock;
    const kioskLow = kiosk != null && (kiosk === 0n || below(kiosk, kioskMinimum));
    const officeLow = officeAvailable && (backOffice === 0n || below(backOffice, officeMinimum));
    const totalLow = total != null && below(total, product.totalMinimumStock);
    return { id, product, site, boxes, pcs, backOffice, kiosk, total, officeAvailable, kioskMinimum, officeMinimum, kioskLow, officeLow, totalLow,
      low: kioskLow || officeLow || totalLow };
  }));
}

function Balance({ amount, minimum, low }) {
  if (amount == null) return <span>—</span>;
  return <span className={low ? 'inventory-review-low' : ''}><strong>{number(amount)}</strong><small>Min {number(minimum || 0)}</small></span>;
}

export default function InventoryManagementPage({ managerView = false }) {
  const today = todayKey();
  const [view, setView] = useState('kiosk');
  const officeOnly = view === 'office';
  const [period, setPeriod] = useState({ from: today, to: today });
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const [snapshotError, setSnapshotError] = useState('');
  const [activity, setActivity] = useState(null);
  const [activityError, setActivityError] = useState('');
  const [location, setLocation] = useState('');
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [stockPage, setStockPage] = useState(0);
  const [capture, setCapture] = useState('');
  const [captureError, setCaptureError] = useState('');
  const captureDialog = useRef(null);
  useEffect(() => {
    if (capture && captureDialog.current && !captureDialog.current.open) captureDialog.current.showModal();
  }, [capture]);
  const days = rangeLength(period.from, period.to);
  const validPeriod = Number.isFinite(days) && days > 0 && period.to <= today;
  const activityValid = validPeriod && days <= 92;

  useEffect(() => {
    let current = true;
    setSnapshot(null); setSnapshotError('');
    Promise.all([request(managerView ? '/admin/inventory-dashboard/snapshot' : '/admin/inventory-management/snapshot'),
      managerView ? Promise.resolve([]) : repository('admins').list()])
      .then(([balances, admins]) => { if (current) setSnapshot({ ...balances, admins }); })
      .catch(error => { if (current) setSnapshotError(error.message); });
    return () => { current = false; };
  }, [revision, managerView]);

  useEffect(() => {
    if (managerView) return;
    setActivity(null); setActivityError('');
    if (!activityValid) return;
    const controller = new AbortController();
    request('/admin/inventory-management/activity?' + new URLSearchParams(period), 'GET', undefined, true, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setActivity(data); })
      .catch(error => { if (!controller.signal.aborted) setActivityError(error.message); });
    return () => controller.abort();
  }, [period, revision, managerView, activityValid]);

  const rows = useMemo(() => snapshot ? stockRows(snapshot.products, snapshot.office.stocks) : [], [snapshot]);
  const scopedRows = rows.filter(row => (!location || row.site.locationId === location) &&
    `${row.product.name} ${row.product.sku || ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const isLow = row => officeOnly ? row.officeLow : row.low;
  const visibleRows = scopedRows.filter(row => !lowOnly || isLow(row)).sort((a, b) =>
    childProductsFirst(a.product, b.product) || Number(isLow(b)) - Number(isLow(a)) ||
    a.product.name.localeCompare(b.product.name) || a.site.locationName.localeCompare(b.site.locationName));
  const currentPage = Math.min(stockPage, Math.max(0, Math.ceil(visibleRows.length / 25) - 1));
  const comparison = useMemo(() => {
    const items = [...(activity || [])];
    for (const admin of snapshot?.admins || []) {
      if (admin.role === 'INVENTORY_MANAGER' && !items.some(row => row.actorId === admin.id))
        items.push({ actorId: admin.id, actorName: admin.name, actorLogin: admin.login, actorRole: admin.role, changes: 0, previousChanges: 0, transfers: 0, unitsSent: 0, previousTransfers: 0, previousUnitsSent: 0, promoterCounts: 0, catalogChanges: 0 });
    }
    return items.sort((a, b) => Number(b.actorRole === 'INVENTORY_MANAGER') - Number(a.actorRole === 'INVENTORY_MANAGER') || b.changes - a.changes || a.actorName.localeCompare(b.actorName));
  }, [activity, snapshot]);
  function refresh() { setRevision(value => value + 1); }
  async function captureAllStock() {
    setCaptureError('');
    try {
      const { toBlob } = await import('html-to-image');
      const frame = document.createElement('section');
      frame.className = 'analysis-dashboard panel inventory-review inventory-capture-frame';
      const title = document.createElement('h2');
      title.textContent = 'Stock management · All locations';
      const caption = document.createElement('p');
      caption.textContent = `${today} (IST) · ${rows.length} product-location balances · Store, back office and combined stock`;
      const tableWrap = document.createElement('div');
      tableWrap.className = 'inventory-review-table';
      const table = document.createElement('table');
      table.className = 'inventory-capture-table';
      table.innerHTML = '<thead><tr><th>Product / SKU</th><th>Store name</th><th>Cartons</th><th>Pcs outside cartons</th><th>Back-office total (pcs)</th><th>Store (pcs)</th><th>Combined (pcs)</th></tr></thead>';
      const body = document.createElement('tbody');
      rows.forEach(row => {
        const values = [`${row.product.name} · ${row.product.sku || row.product.role}`, row.site.locationName, row.product.unitsPerBox > 0 ? number(row.boxes) : '—', row.officeAvailable ? number(row.pcs) : '—', row.officeAvailable ? number(row.backOffice) : '—', row.kiosk == null ? '—' : number(row.kiosk), row.total == null ? '—' : number(row.total)];
        const tr = document.createElement('tr');
        values.forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); });
        body.append(tr);
      });
      table.append(body);
      tableWrap.append(table);
      frame.append(title, caption, tableWrap);
      document.body.append(frame);
      try {
        const blob = await toBlob(frame, {
          width: frame.offsetWidth,
          height: frame.offsetHeight,
          pixelRatio: 1.25,
          skipFonts: true,
          style: { position: 'static', left: 'auto', top: 'auto' },
        });
        if (!blob) throw new Error('Could not create stock image.');
        setCapture(URL.createObjectURL(blob));
      } finally { frame.remove(); }
    } catch (error) { setCaptureError(error.message || 'Could not capture stock image.'); }
  }
  const previousFrom = activityValid ? offsetDate(period.from, -days) : null;
  const previousTo = activityValid ? offsetDate(period.from, -1) : null;
  const loading = !snapshot && !snapshotError;
  return <div className="analysis-dashboard inventory-review">
    <div className="pagehead dashboard-pagehead"><h1>{managerView ? 'Inventory Manager Dashboard' : 'Management'}</h1><button className="plain" onClick={refresh}><RefreshCw />Refresh</button></div>
    {snapshotError && <p className="error" role="alert">Stock snapshot unavailable. {snapshotError}</p>}
    {activityError && <p className="error" role="alert">Activity comparison unavailable. {activityError}</p>}
    {managerView && <div className="manager-dashboard-actions">
      <a href="#inventory-back-office">Manage back-office inventory</a><a href="#inventory-kiosk">Manage store inventory</a><a href="#products">Manage products</a>
    </div>}
    <section className="panel dashboard-panel inventory-review-section">
      <header className="dashboard-panel-heading stock-view-heading"><h2>Stock management</h2>
        <div className="dashboard-presets" role="group" aria-label="Stock view">
          {Object.entries({ kiosk: 'Store · Pcs', office: 'Back office · Cartons & pcs', combined: 'Combined stock' }).map(([key, label]) =>
            <button type="button" key={key} aria-pressed={view === key} onClick={() => { setView(key); setStockPage(0); }}>{label}</button>)}
        </div>
        <button type="button" className="plain" aria-label="Capture all locations" title="Capture all locations" onClick={captureAllStock}><Camera size={18} /></button>
      </header>
      {view === 'kiosk' ? <DailyStockReconciliation locations={snapshot?.locations || []} products={snapshot?.products || []}
        revision={revision} managerView={managerView} onCorrected={refresh} /> : <>
      <p className="dashboard-neutral">{officeOnly ? 'Current back-office stock' : 'Current balances across both stock sources'}</p>
      <div className="dashboard-filter-fields inventory-review-tools">
        <label>Store name<select value={location} onChange={event => { setLocation(event.target.value); setStockPage(0); }}><option value="">All stores</option>{snapshot?.locations.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        <label>Product or SKU<input value={search} onChange={event => { setSearch(event.target.value); setStockPage(0); }} placeholder="Search products" /></label>
        <label className="inventory-review-checkbox"><input type="checkbox" checked={lowOnly} onChange={event => { setLowOnly(event.target.checked); setStockPage(0); }} />Low stock only</label>
      </div>
      {snapshot?.office.unassignedBoxes > 0 && <p className="error">{number(snapshot.office.unassignedBoxes)} legacy cartons have no assigned store and are excluded from comparisons.</p>}
      <div className="inventory-review-table" role="region" aria-label="Current stock comparison" tabIndex={0}><table><thead><tr><th>Product / SKU</th><th>Store name</th><th>Cartons</th><th>Pcs outside cartons</th><th>Back-office total (pcs)</th>{!officeOnly && <><th>Store (pcs)</th><th>Combined (pcs)</th></>}<th>Status</th></tr></thead><tbody>
        {visibleRows.slice(currentPage * 25, (currentPage + 1) * 25).map(row => <tr key={row.id}>
          <td><strong>{row.product.name}</strong><small>{row.product.sku} · {row.product.role === 'CHILD' ? 'Minis' : 'Units'}</small></td><td>{row.site.locationName}</td>
          <td>{row.product.unitsPerBox > 0 ? number(row.boxes) : '—'}{row.product.unitsPerBox > 0 && <small>{number(row.product.unitsPerBox)} per carton</small>}</td><td>{row.officeAvailable ? number(row.pcs) : '—'}</td>
          <td>{row.officeAvailable ? <Balance amount={row.backOffice} minimum={row.officeMinimum} low={row.officeLow} /> : '—'}</td>
          {!officeOnly && <><td><Balance amount={row.kiosk} minimum={row.kioskMinimum} low={row.kioskLow} /></td><td><Balance amount={row.total} minimum={row.product.totalMinimumStock} low={row.totalLow} /></td></>}
          <td><span className={'inventory-review-tag ' + (isLow(row) ? 'inventory-review-low' : '')}>{officeOnly ? !row.officeAvailable ? 'Unavailable' : row.backOffice === 0n ? 'Empty' : row.officeLow ? 'Low stock' : 'No alert'
            : row.kiosk == null ? 'Store stock not entered' : row.kiosk === 0n ? 'Store empty' : row.low ? 'Low stock' : 'No alert'}</span></td>
        </tr>)}
        {!visibleRows.length && <tr><td colSpan={officeOnly ? 6 : 8} className="empty">{loading ? 'Loading stock…' : 'No balances match the filters.'}</td></tr>}
      </tbody></table></div>
      <div className="inventory-review-pagination"><span>{number(visibleRows.length)} balances</span><button className="plain" disabled={currentPage === 0} onClick={() => setStockPage(currentPage - 1)}><ChevronLeft />Previous</button><button className="plain" disabled={(currentPage + 1) * 25 >= visibleRows.length} onClick={() => setStockPage(currentPage + 1)}>Next<ChevronRight /></button></div>
      </>}
    </section>
    {!managerView && <section className="panel dashboard-panel inventory-review-section">
      <header className="dashboard-panel-heading"><div><h2>Inventory activity by account</h2>
        <p>{activityValid ? `${period.from} to ${period.to} compared with ${previousFrom} to ${previousTo} (IST)` : 'Select a date range of up to 92 days for account activity.'}</p></div></header>
      <div className="dashboard-filter-fields inventory-review-tools">
        <label>From<input type="date" max={today} value={period.from} onChange={event => setPeriod({ ...period, from: event.target.value })} /></label>
        <label>To<input type="date" min={period.from} max={today} value={period.to} onChange={event => setPeriod({ ...period, to: event.target.value })} /></label>
      </div>
      <div className="inventory-review-table" role="region" aria-label="Account activity comparison" tabIndex={0}><table><thead><tr><th>Account</th><th>Current changes</th><th>Previous changes</th><th>Difference</th><th>Transfers</th><th>Units sent</th><th>Promoter counts</th><th>Catalog changes</th></tr></thead><tbody>
        {activityValid && activity && comparison.map(row => <tr key={row.actorId}><td><strong>{row.actorName}</strong><small>{roles[row.actorRole] || row.actorRole} · {row.actorLogin}</small></td><td>{number(row.changes)}</td><td>{number(row.previousChanges)}</td><td>{row.changes > row.previousChanges ? '+' : ''}{number(row.changes - row.previousChanges)}</td><td><strong>{number(row.transfers)}</strong><small>Prior {number(row.previousTransfers)}</small></td><td><strong>{number(row.unitsSent)}</strong><small>Prior {number(row.previousUnitsSent)}</small></td><td>{number(row.promoterCounts)}</td><td>{number(row.catalogChanges)}</td></tr>)}
        {(!activityValid || !activity || !comparison.length) && <tr><td colSpan={8} className="empty">{!activityValid ? 'Select a valid activity period.' : !activity && !activityError ? 'Loading activity…' : 'No recorded activity.'}</td></tr>}
      </tbody></table></div>
    </section>}
    <dialog ref={captureDialog} className="dialog dashboard-screenshot-dialog" onClose={() => { if (capture) URL.revokeObjectURL(capture); setCapture(''); }}><header><h2>All locations stock image</h2><button type="button" onClick={() => captureDialog.current?.close()}>Close</button></header><div className="dashboard-screenshot-body">{capture ? <img src={capture} alt="Store, back-office, and combined stock across all locations" /> : captureError ? <p role="alert">{captureError}</p> : <p role="status">Capturing stock image…</p>}</div><footer>{capture && <a className="blue dashboard-screenshot-download" href={capture} download="udi-stock-all-locations.png">Download image</a>}</footer></dialog>
  </div>;
}
