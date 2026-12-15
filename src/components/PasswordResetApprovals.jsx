import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export default function PasswordResetApprovals({ onLogout }) {
  const [requests, setRequests] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const result = await api.getPasswordResets();
    setRequests(result.requests);
    setError('');
  }, []);

  useEffect(() => {
    let active = true;
    api.getPasswordResets().then((result) => { if (active) setRequests(result.requests); })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) onLogout();
        else setError(err.message);
      });
    return () => { active = false; };
  }, [onLogout]);

  const action = async (request, approve) => {
    const prompt = approve ?
      `Have you verified with ${request.name} (${request.username}) that they requested this reset? Approving will replace their password and sign out their devices.` :
      `Decline the password reset for ${request.name} (${request.username})? Their current password will stay unchanged.`;
    if (!confirm(prompt)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (approve) await api.approvePasswordReset(request.id);
      else await api.declinePasswordReset(request.id);
      setMessage(`${approve ? 'Approved' : 'Declined'} the password reset for ${request.name}.`);
      await load();
    } catch (err) {
      if (err.status === 401) onLogout();
      else setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <section className="registration-approvals" aria-labelledby="password-reset-heading">
      <div className="row-between">
        <h2 id="password-reset-heading">Password reset requests {requests ? `(${requests.length})` : ''}</h2>
        <button className="btn btn-ghost" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await load(); } catch (err) {
            if (err.status === 401) onLogout(); else setError(err.message);
          } finally { setBusy(false); }
        }}>Refresh password resets</button>
      </div>
      <p className="muted small">Verify each request directly with the player before approving. Passwords are never shown.</p>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}
      {!requests && !error && <p className="muted" role="status">Loading password reset requests…</p>}
      {requests?.length === 0 && <p className="muted">No password resets awaiting approval.</p>}
      {requests?.map((request) => (
        <article className="registration-request" key={request.id}>
          <h3>{request.name}</h3>
          <p>Username: <strong>{request.username}</strong></p>
          <div className="actions">
            <button className="btn btn-primary" disabled={busy} onClick={() => action(request, true)}>Approve</button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => action(request, false)}>Decline</button>
          </div>
        </article>
      ))}
    </section>
  );
}
