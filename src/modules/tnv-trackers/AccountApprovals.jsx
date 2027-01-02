import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, X } from 'lucide-react';
import { request } from '../../core/http/httpClient.js';

const path = '/admin/tnv-account-requests';
const roles = { HO: 'HO', BRAND_MANAGER: 'Brand Manager', ASM: 'Area Sales Manager (ASM)' };
const statuses = { PENDING: 'Pending', APPROVED: 'Approved', AUTO_APPROVED: 'Auto-approved', REJECTED: 'Rejected' };
const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

export default function AccountApprovals() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [history, setHistory] = useState(false);
  const [message, setMessage] = useState('');
  async function refresh(change, success) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (change) {
        await change();
        setMessage(success);
      }
      setData(await request(path));
    } catch (failure) {
      setError(failure.message || 'Unable to load requests. Please refresh.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { void refresh(); }, []);

  function mode(autoApprove) {
    if (autoApprove && !window.confirm('Anyone who submits a new request can immediately sign in as HO, Brand Manager or ASM without review. Enable auto-approval?')) return;
    void refresh(() => request(path + '/policy', 'PUT', { autoApprove }),
      autoApprove ? 'New requests will be approved automatically.' : 'New requests will require approval.');
  }
  function decide(row, approve) {
    const action = approve ? 'Approve' : 'Reject';
    if (!window.confirm(action + ' ' + row.name + ' (' + row.login + ') for ' + roles[row.role] + '?')) return;
    void refresh(() => request(path + '/' + row.id + '/' + action.toLowerCase(), 'POST'),
      row.login + (approve ? ' can now sign in.' : ' was rejected.'));
  }
  const requests = data?.requests || [];
  const rows = requests.filter(row => (row.status === 'PENDING') !== history);
  const pending = requests.filter(row => row.status === 'PENDING').length;
  return <section className="panel table-panel" aria-label="TNV account approvals">
    <div className="table-controls">
      <div className="toolbar">
        <h2>Account approvals</h2>
        <div className="spacer" />
        <label>New requests{' '}
          <select value={data ? String(data.autoApprove) : ''} disabled={busy || !data}
            onChange={event => mode(event.target.value === 'true')}>
            {!data && <option value="">—</option>}
            <option value="false">Approve individually</option>
            <option value="true">Auto-approve</option>
          </select>
        </label>
        <button className="plain" disabled={busy} onClick={() => refresh()}><RefreshCw />Refresh</button>
      </div>
      {data?.autoApprove && <div className="toolbar" role="status">New accounts get their requested role immediately. Existing pending requests still need review.</div>}
      <div className="toolbar">
        <button className={history ? 'plain' : 'green'} aria-pressed={!history} onClick={() => setHistory(false)}>Pending ({pending})</button>
        <button className={history ? 'green' : 'plain'} aria-pressed={history} onClick={() => setHistory(true)}>History</button>
        {message && <span role="status">{message}</span>}
        {error && <span className="error" role="alert">{error}</span>}
      </div>
    </div>
    <div className="tablewrap" tabIndex={0}>
      <table aria-busy={busy}>
        <thead><tr><th>Name</th><th>Username</th><th>Email ID</th><th>Requested role</th><th>Submitted (IST)</th><th>{history ? 'Status' : 'Actions'}</th></tr></thead>
        <tbody>
          {rows.map(row => <tr key={row.id}>
            <td><strong>{row.name}</strong></td><td>{row.login}</td><td>{row.email || '—'}</td><td>{roles[row.role]}</td>
            <td>{date.format(new Date(row.requested_at))}</td>
            <td>{history ? statuses[row.status] : <>
              <button className="green" disabled={busy} onClick={() => decide(row, true)}><Check />Approve</button>{' '}
              <button className="plain" disabled={busy} onClick={() => decide(row, false)}><X />Reject</button>
            </>}</td>
          </tr>)}
          {!rows.length && <tr><td className="empty" colSpan={6}>{busy ? 'Loading requests…' : error ? 'Refresh to try again.' : history ? 'No reviewed requests yet.' : 'No requests awaiting approval.'}</td></tr>}
        </tbody>
      </table>
    </div>
  </section>;
}
