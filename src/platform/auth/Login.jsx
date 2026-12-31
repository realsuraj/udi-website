import React, { useState } from 'react';
import { Store, UserCircle, Lock, Eye, EyeOff } from 'lucide-react';
import { login } from '../../core/http/httpClient.js';

export default function Login({ onLogin, themeSwitch }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { onLogin(await login(username, password)); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }
  return <main className="login">
    <section className="loginbox">
      <div className="loginbrand">
        <span className="brand-mark"><Store aria-hidden="true" /></span>
        <span className="brand-name">UDI Management</span>
        {themeSwitch}
      </div>
      <div className="loginbody">
        <h1>Administrator sign in</h1>
        <p>Sign in to your Pick &amp; Mix, Finance or TNV Trackers workspace.</p>
        <form onSubmit={submit}>
          <label>Username<div className="inputicon"><UserCircle /><input autoComplete="username" required
            value={username} onChange={event => setUsername(event.target.value)} placeholder="Enter username" /></div></label>
          <label>Password<div className="inputicon"><Lock /><input autoComplete="current-password" required
            type={show ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter password" />
            <button type="button" aria-label="Toggle password visibility" aria-pressed={show}
              onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button></div></label>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="blue signin" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </section>
    <small>Promoter Management System</small>
  </main>;
}
