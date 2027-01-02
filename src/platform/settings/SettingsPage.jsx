import { SectionTitle, Status } from '../../shared/forms/SettingsUi.jsx';
import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { notificationSettings } from './notificationApi.js';
import { request } from '../../core/http/httpClient.js';
import './settings.css';

const providers = [
  { key: 'GMAIL', label: 'Gmail' },
  { key: 'GOOGLE_WORKSPACE', label: 'Google Workspace' },
  { key: 'SERVER_SMTP', label: 'Server SMTP' },
];
const frequencies = [
  ['dailySales', 'Daily sales report', 'Every morning at 8:00 a.m. IST.'],
  ['weeklySales', 'Weekly sales report', 'Mondays at 8:00 a.m. IST.'],
  ['monthlySales', 'Monthly sales report', 'On the first of each month at 8:00 a.m. IST.'],
];
function SettingsRow({ id, label, description, children }) {
  return <div className="settings-row">
    <div className="settings-row-label">
      {id ? <label id={id + '-label'} htmlFor={id}>{label}</label> : <strong>{label}</strong>}
      {description && <p id={id ? id + '-help' : undefined}>{description}</p>}
    </div>
    <div className="settings-row-control">{children}</div>
  </div>;
}

function SettingsSwitch({ id, label, description, checked, onChange }) {
  return <SettingsRow id={id} label={label} description={description}>
    <label className="settings-toggle">
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.target.checked)}
        aria-labelledby={id + '-label'} aria-describedby={id + '-help'} />
      <span className="settings-toggle-track" aria-hidden="true" />
      <span aria-hidden="true">{checked ? 'On' : 'Off'}</span>
    </label>
  </SettingsRow>;
}

function StorePhotoSettings() {
  const path = '/admin/trackers/visibility/photo-policy';
  const [days,setDays] = useState('');
  const [busy,setBusy] = useState(true);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    request(path,'GET',undefined,true,{signal:controller.signal})
      .then(policy=>setDays(policy.days))
      .catch(e=>{if(!controller.signal.aborted) setError(e.message);})
      .finally(()=>{if(!controller.signal.aborted) setBusy(false);});
    return ()=>controller.abort();
  },[]);
  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const policy = await request(path,'PUT',{days:Number(days)});
      setDays(policy.days);
      setMessage('Photo expiry saved.');
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <section className="settings-section" aria-label="Store visibility photos">
    <SectionTitle title="Store visibility photos" description="After expiry, visitors must upload new photos. Older images stay in the store history."/>
    <form className="settings-form" onSubmit={save}>
      <fieldset className="settings-rows" disabled={busy}>
        <SettingsRow id="photo-expiry" label="Photo expiry (days)" description="Applies to all stores from the time each photo set was uploaded.">
          <input id="photo-expiry" type="number" required min="1" max="3650" value={days}
            onChange={event=>{setDays(event.target.value);setMessage('');}}/>
        </SettingsRow>
      </fieldset>
      <div className="settings-actions"><button className="blue" disabled={busy}><Save/>Save photo expiry</button><Status message={message} error={error}/></div>
    </form>
  </section>;
}

function InventoryScheduleSettings() {
  const path = '/admin/settings/inventory-schedule';
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request(path, 'GET', undefined, true, { signal: controller.signal }).then(setDraft)
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [reload]);
  function edit(field, value) {
    setDraft(current => ({ ...current, [field]: value }));
    setMessage(''); setError('');
  }
  async function save(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const { frequency, weekday, monthDay } = draft;
      setDraft(await request(path, 'PUT', { frequency, weekday, monthDay }));
      setMessage('Inventory schedule saved.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <section className="settings-section" aria-label="Inventory update schedule">
    <SectionTitle title="Inventory update schedule" description="Control when promoters can edit Kiosk and Back office counts. All dates follow IST." />
    {draft ? <form className="settings-form" onSubmit={save}>
      <fieldset className="settings-rows" disabled={busy}>
        <SettingsRow id="inventory-frequency" label="Update frequency">
          <select id="inventory-frequency" value={draft.frequency} onChange={event => edit('frequency', event.target.value)}>
            <option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option>
          </select>
        </SettingsRow>
        {draft.frequency === 'WEEKLY' && <SettingsRow id="inventory-weekday" label="Update day">
          <select id="inventory-weekday" value={draft.weekday} onChange={event => edit('weekday', Number(event.target.value))}>
            {days.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}
          </select>
        </SettingsRow>}
        {draft.frequency === 'MONTHLY' && <SettingsRow id="inventory-monthday" label="Day of month" description="Shorter months use their last day.">
          <select id="inventory-monthday" value={draft.monthDay} onChange={event => edit('monthDay', Number(event.target.value))}>
            {Array.from({ length: 31 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
          </select>
        </SettingsRow>}
      </fieldset>
      <div className="settings-actions"><button className="blue" disabled={busy}><Save aria-hidden="true" />{busy ? 'Saving…' : 'Save schedule'}</button><Status message={message} error={error} /></div>
    </form> : error ? <><Status error={error} /><button type="button" onClick={() => { setError(''); setReload(value => value + 1); }}>Retry</button></> : <p role="status">Loading inventory schedule…</p>}
  </section>;
}

function SenderSettings({ sender, loadError, onSaved }) {
  const [provider, setProvider] = useState(sender.provider);
  const [email, setEmail] = useState(sender.provider === 'SERVER_SMTP' ? '' : sender.email);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const useServer = provider === 'SERVER_SMTP';
  const needsPassword = !useServer && (provider !== sender.provider || email.trim() !== sender.email || !sender.configured);
  const changed = provider !== sender.provider || (!useServer && (email.trim() !== sender.email || password.trim()));

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onSaved(await notificationSettings.saveSender({
        provider, email: useServer ? '' : email.trim(), appPassword: useServer ? '' : password, revision: sender.revision,
      }));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <form className="settings-form" onSubmit={save}>
    <fieldset className="settings-rows" disabled={busy}>
      <SettingsRow id="sender-provider" label="Email provider">
        <select id="sender-provider" value={provider} onChange={event => { setProvider(event.target.value); setPassword(''); setError(''); }}>
          {providers.map(option => <option value={option.key} key={option.key}>{option.label}</option>)}
        </select>
      </SettingsRow>
      {useServer ? <SettingsRow label="Server sender">
        <span className="settings-server-address">{sender.provider === 'SERVER_SMTP' ? sender.email || 'No address configured' : 'Uses the server’s configured SMTP address'}</span>
      </SettingsRow> : <>
        <SettingsRow id="sender-email" label="Sender email address">
          <input id="sender-email" type="email" autoComplete="off" required maxLength={254} value={email}
            placeholder={provider === 'GMAIL' ? 'yourname@gmail.com' : 'reports@yourcompany.com'}
            onChange={event => setEmail(event.target.value)} />
        </SettingsRow>
        <SettingsRow id="sender-app-password" label="Google app password" description={<>Create an app password after enabling 2-Step Verification.{' '}
          <a href="https://support.google.com/accounts/answer/185833" target="_blank" rel="noreferrer">Google setup guide</a></>}>
          <input id="sender-app-password" type="password" autoComplete="new-password" required={needsPassword} maxLength={32} value={password}
            placeholder={needsPassword ? '16-character app password' : 'Enter a new app password to replace it'}
            onChange={event => setPassword(event.target.value)} aria-describedby="sender-app-password-help" />
        </SettingsRow>
      </>}
    </fieldset>
    <div className="settings-actions">
      <button className="blue" disabled={busy || !changed}><Save aria-hidden="true" />{busy ? 'Verifying…' : useServer ? 'Save sender' : 'Verify and save'}</button>
      <Status error={error || loadError} />
    </div>
  </form>;
}

function EmailSettings() {
  const [sender, setSender] = useState(null);
  const [settings, setSettings] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadKey, setLoadKey] = useState(0);
  const [senderError, setSenderError] = useState('');
  const [recipientError, setRecipientError] = useState('');
  const [senderMessage, setSenderMessage] = useState('');
  const [recipientMessage, setRecipientMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setSenderError('');
    setRecipientError('');
    notificationSettings.getSender(controller.signal).then(setSender)
      .catch(failure => { if (!controller.signal.aborted) setSenderError(failure.message); });
    notificationSettings.get(controller.signal).then(result => { setSettings(result.preferences); setDraft(result.preferences); })
      .catch(failure => { if (!controller.signal.aborted) setRecipientError(failure.message); });
    return () => controller.abort();
  }, [loadKey]);

  function edit(field, value) {
    setDraft(current => ({ ...current, [field]: value }));
    setRecipientMessage('');
    setRecipientError('');
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setRecipientError('');
    setRecipientMessage('');
    try {
      const result = await notificationSettings.save(draft);
      setSettings(result.preferences);
      setDraft(result.preferences);
      setRecipientMessage('Notification preferences saved.');
    } catch (failure) { setRecipientError(failure.message); }
    finally { setBusy(false); }
  }

  function retry() { setLoadKey(value => value + 1); }

  return <>
    <section className="settings-section" aria-label="Email notifications">
      <SectionTitle title="Email notifications" description="Manage recipients and report schedules." />
      {draft ? <form className="settings-form" onSubmit={save}>
        <fieldset className="settings-rows" disabled={busy}>
          <SettingsRow id="sales-recipients" label="Sales report recipients" description="Separate email addresses with commas.">
            <input id="sales-recipients" type="email" multiple value={draft.salesEmail} placeholder="sales@example.com, manager@example.com"
              required={frequencies.some(([key]) => draft[key])} onChange={event => edit('salesEmail', event.target.value)} aria-describedby="sales-recipients-help" />
          </SettingsRow>
          {frequencies.map(([key, label, description]) => <SettingsSwitch key={key} id={key} label={label} description={description}
            checked={draft[key]} onChange={value => edit(key, value)} />)}
          <SettingsRow id="stock-recipients" label="Low-stock recipients" description="Separate email addresses with commas.">
            <input id="stock-recipients" type="email" multiple value={draft.stockEmail} placeholder="stock@example.com, operations@example.com"
              required={draft.stockAlerts} onChange={event => edit('stockEmail', event.target.value)} aria-describedby="stock-recipients-help" />
          </SettingsRow>
          <SettingsSwitch id="stock-alerts" label="Low-stock alerts" description="Email recipients when stock reaches a configured minimum."
            checked={draft.stockAlerts} onChange={value => edit('stockAlerts', value)} />
        </fieldset>
        <div className="settings-actions">
          <button className="blue" disabled={busy || Object.keys(draft).every(key => draft[key] === settings[key])}>
            <Save aria-hidden="true" />{busy ? 'Saving…' : 'Save notifications'}
          </button>
          <Status message={recipientMessage} error={recipientError} />
        </div>
      </form> : recipientError ? <><Status error={recipientError} /><button type="button" className="plain" onClick={retry}>Retry</button></> :
        <p role="status">Loading notification preferences…</p>}
    </section>
    <section className="settings-section" aria-label="Email sender">
      <SectionTitle title="Email sender" description="Choose the From address for reports and alerts.">
        {sender && <span className={'settings-badge' + (sender.configured ? ' configured' : '')}>{sender.configured ? 'Configured' : 'Setup required'}</span>}
      </SectionTitle>
      {sender ? <>
        <SenderSettings key={sender.revision} sender={sender} loadError={senderError} onSaved={result => {
          setSender(result); setSenderMessage('Email sender saved.');
        }} />
        <Status message={senderMessage} />
      </> : senderError ? <><Status error={senderError} /><button type="button" className="plain" onClick={retry}>Retry</button></> :
        <p role="status">Loading sender settings…</p>}
    </section>
  </>;
}

export default function SettingsPage({ navigation, children }) {
  return <>
    <div className="pagehead"><div><h1>Settings</h1><p>Manage stock thresholds, email delivery, and report schedules.</p></div></div>
    {navigation}
    <div className="settings-page">
      <div className="panel settings-surface">
        <StorePhotoSettings />
        <InventoryScheduleSettings />
        <EmailSettings />
        {children}
      </div>
    </div>
  </>;
}
