import React, { useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Search, X } from 'lucide-react';
import { request } from '../../../core/http/httpClient.js';
import { updateProductMinimums } from './inventoryApi.js';
import { childProductsFirst, productRole } from '../products/domain/productPricing.js';
import RowActions from '../../../shared/tables/RowActions.jsx';
import { SectionTitle, Status } from '../../../shared/forms/SettingsUi.jsx';

const scopes = [
  { key: 'minimumStock', label: 'Store', description: 'Stock available at the store.' },
  { key: 'backOfficeMinimumStock', label: 'Back office', description: 'Cartons converted to units, plus pieces.' },
  { key: 'totalMinimumStock', label: 'Total stock', description: 'Store and back-office stock added together at each store.' },
];
const minimumCategories = [
  { scope: scopes[0], role: 'PARENT', label: 'Store · Parent product' },
  { scope: scopes[0], role: 'CHILD', label: 'Store · Child product' },
  { scope: scopes[1], role: 'PARENT', label: 'Back office · Parent product' },
  { scope: scopes[1], role: 'CHILD', label: 'Back office · Child product' },
  { scope: scopes[2], label: 'Combined stock' },
];
const formatNumber = new Intl.NumberFormat('en-IN');
const tracksOffice = product => product.unitsPerBox > 0 || product.role === 'CHILD';

function MinimumDialog({ productList, rule, onClose, onSaved }) {
  const dialog = useRef(null);
  const [categoryIndex, setCategoryIndex] = useState(() => rule ? minimumCategories.findIndex(({ scope, role }) =>
    scope === rule.scope && (!role || role === productRole(rule.product))) : 0);
  const [productId, setProductId] = useState(rule?.product.id || '');
  const [locationId, setLocationId] = useState(rule?.site?.locationId || '');
  const [quantity, setQuantity] = useState(rule ? String(rule.quantity) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { scope, role } = minimumCategories[categoryIndex];
  const scopeKey = scope.key;
  const eligible = productList.filter(row => (!role || productRole(row) === role) &&
    (scope !== scopes[1] || tracksOffice(row) || row.id === rule?.product.id));
  const product = eligible.find(row => row.id === productId);
  const site = product?.locationStocks?.find(row => row.locationId === locationId);
  const override = site?.minimumOverrides?.[scopeKey];
  const defaultAmount = product?.[scopeKey] ?? 0;
  const current = site ? override : defaultAmount;
  const amount = Number(quantity);
  const valid = product && quantity !== '' && Number.isInteger(amount) && amount >= 0 && amount <= 2147483647 && amount !== current;
  useEffect(() => { dialog.current.showModal(); }, []);

  function selectProduct(id) {
    const selected = eligible.find(row => row.id === id);
    setProductId(id);
    setLocationId('');
    setQuantity(selected ? String(selected[scopeKey] ?? 0) : '');
    setError('');
  }

  function selectLocation(id) {
    const selected = product.locationStocks?.find(row => row.locationId === id);
    setLocationId(id);
    setQuantity(String(selected?.minimumOverrides?.[scopeKey] ?? defaultAmount));
    setError('');
  }

  async function save(inherit = false) {
    if (busy || (inherit ? override == null : !valid)) return;
    setBusy(true);
    setError('');
    try {
      const updated = await updateProductMinimums(product.id, {
        ...(site && { locationId }),
        [scopeKey]: inherit ? null : amount,
      });
      dialog.current?.close();
      onSaved(updated, inherit ? 'This store now uses the default minimum.' : 'Stock minimum saved.');
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return <dialog className="dialog settings-dialog" ref={dialog} aria-labelledby="minimum-dialog-title" onClose={onClose}
    onCancel={event => { if (busy) event.preventDefault(); }}>
    <header><div><h2 id="minimum-dialog-title">{rule ? 'Edit stock minimum' : 'Add stock minimum'}</h2>
      <p>Set a default for all stores or an override for one store.</p></div>
      <button type="button" aria-label="Close" disabled={busy} onClick={() => dialog.current.close()}><X /></button>
    </header>
    <form onSubmit={event => { event.preventDefault(); void save(); }}>
      <fieldset className="settings-fields settings-dialog-fields" disabled={busy}>
        <label>Warning category<select autoFocus value={categoryIndex} disabled={Boolean(rule)} onChange={event => {
          setCategoryIndex(Number(event.target.value));
          selectProduct('');
        }}>
          {minimumCategories.map((option, index) => <option value={index} key={option.label}>{option.label}</option>)}
        </select></label>
        <label>Product<select required value={productId} disabled={Boolean(rule)} onChange={event => selectProduct(event.target.value)}>
          <option value="">Choose a product</option>
          {eligible.map(row => <option value={row.id} key={row.id}>{row.name}{row.sku ? ' · ' + row.sku : ''}</option>)}
        </select></label>
        {scope !== scopes[2] && <label>Store name<select value={locationId} disabled={!product || Boolean(rule)} onChange={event => selectLocation(event.target.value)}>
          <option value="">All stores (default)</option>
          {product?.locationStocks?.map(row => <option value={row.locationId} key={row.locationId}>{row.locationName}</option>)}
        </select></label>}
        <p className="settings-hint">{scope.description}</p>
        {site && <p className="settings-hint">Default minimum: {formatNumber.format(defaultAmount)}. {override == null ? 'This store uses the default.' : 'This store has its own minimum.'}</p>}
        <label>Minimum {product?.role === 'CHILD' ? 'minis' : 'units'}<input type="number" required step="1" min="0" max="2147483647"
          value={quantity} placeholder="Enter minimum quantity" onChange={event => setQuantity(event.target.value)} /></label>
        <p className="settings-hint">Set to 0 to turn off this alert. Alerts start at or below the minimum.</p>
        <Status error={error} />
      </fieldset>
      <footer><button type="button" className="plain" disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
        {override != null && <button type="button" className="plain" disabled={busy} onClick={() => void save(true)}>Use default</button>}
        <button type="submit" className="blue" disabled={busy || !valid}>{busy ? 'Saving…' : 'Save minimum'}</button></footer>
    </form>
  </dialog>;
}

export default function MinimumStockSettings() {
  const [products, setProducts] = useState(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [message, setMessage] = useState('');
  const [editor, setEditor] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    request('/admin/products', 'GET', undefined, true, { signal: controller.signal })
      .then(rows => setProducts([...rows].sort(childProductsFirst)))
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [reload]);

  const term = query.trim().toLowerCase();
  const rules = (products || []).flatMap(product => scopes.flatMap(scope => [
    ...(product[scope.key] > 0 ? [{ product, scope, quantity: product[scope.key] }] : []),
    ...(product.locationStocks || []).filter(site => site.minimumOverrides?.[scope.key] != null)
      .map(site => ({ product, scope, site, quantity: site.minimumOverrides[scope.key] })),
  ]));
  const matching = rules.filter(({ product, scope, site }) =>
    `${product.name} ${product.sku} ${scope.label} ${product.role} ${site?.locationName ?? 'All stores'}`.toLowerCase().includes(term));

  return <section className="settings-section settings-stock" aria-label="Stock minimums">
    <SectionTitle title="Stock minimums" description="Manage warning thresholds by stock area, product type, and store.">
      <button type="button" className="blue" disabled={!products?.length} onClick={() => { setMessage(''); setEditor({}); }}>
        <Plus aria-hidden="true" />Add minimum
      </button>
    </SectionTitle>
    {error ? <><Status error={error} /><button type="button" className="plain" onClick={() => setReload(value => value + 1)}>Retry</button></> :
      !products ? <p role="status">Loading products…</p> : <>
        {rules.length > 0 && <div className="settings-table-tools">
          <label className="search-field settings-search"><Search aria-hidden="true" />
            <input type="search" aria-label="Search stock minimums" placeholder="Search product, SKU, area, or store"
              value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          <span>{formatNumber.format(matching.length)} {matching.length === 1 ? 'minimum' : 'minimums'}</span>
        </div>}
        {matching.length > 0 ? <div className="tablewrap settings-table" tabIndex={0} role="region" aria-label="Configured stock minimums">
          <table>
            <thead><tr><th scope="col">Product</th><th scope="col">Stock area</th><th scope="col">Store name</th><th scope="col">Minimum</th><th scope="col"><span className="settings-sr-only">Actions</span></th></tr></thead>
            <tbody>{matching.map(rule => <tr key={JSON.stringify([rule.product.id, rule.scope.key, rule.site?.locationId])}>
              <td><strong>{rule.product.name}</strong><small>{rule.product.sku}{rule.product.status === 'Inactive' ? ' · Inactive' : ''}</small></td>
              <td><span className="settings-area" data-area={rule.scope.key}>{rule.scope.label}</span></td>
              <td>{rule.site?.locationName ?? 'All stores (default)'}</td>
              <td><strong>{formatNumber.format(rule.quantity)}</strong> {rule.product.role === 'CHILD' ? 'minis' : 'units'}</td>
              <td><RowActions label={`More actions for ${rule.scope.label} minimum for ${rule.product.name} at ${rule.site?.locationName ?? 'all stores'}`} items={[
                { label: 'Edit', icon: Pencil, onSelect: () => { setMessage(''); setEditor({ rule }); } },
              ]} /></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="settings-empty">{term ? 'No minimums match your search.' : 'No stock minimums configured.'}</div>}
        <Status message={message} />
      </>}
    {editor && <MinimumDialog productList={products} rule={editor.rule} onClose={() => setEditor(null)} onSaved={(product, status) => {
      setProducts(rows => rows.map(row => row.id === product.id ? product : row));
      setMessage(status);
      setEditor(null);
    }} />}
  </section>;
}

