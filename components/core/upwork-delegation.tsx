'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useCoreAuth } from '@/context/core-auth';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Delegation = { revision: number; milestone_reference: string | null; scope: string | null; current: boolean; can_decide: boolean };

export function UpworkDelegation({ record, binding, saved }: { record: string; binding: string; saved: () => void }) {
  const { user } = useCoreAuth();
  const organization = user?.organization_id;
  const path = `/upwork/proposals/${record}/contract-project/delegation/${binding}`;
  const [decision, setDecision] = useState<Delegation | null>(null);
  const [pending, setPending] = useState<{ key: string; payload: Record<string, unknown> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Delegation>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setDecision(value);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Delegation evidence could not be loaded.');
    });
    return () => controller.abort();
  }, [organization, path]);

  async function recordDecision(event: FormEvent<HTMLFormElement>, action: 'grant' | 'revoke') {
    event.preventDefault();
    if (!decision?.milestone_reference) return;
    setBusy(true);
    setError('');
    try {
      const form = new FormData(event.currentTarget);
      const payload: Record<string, unknown> = { action, expected_revision: decision.revision, milestone_reference: decision.milestone_reference };
      if (!pending && action === 'grant') Object.assign(payload, { scope: form.get('scope'), consent_reference: form.get('consent_reference'),
        valid_until: new Date(String(form.get('valid_until')) + 'Z').toISOString(), client_consent_reviewed: form.has('reviewed') });
      const attempt = pending ?? { key: crypto.randomUUID(), payload };
      setPending(attempt);
      await scopedRequest(organization, path, { ...jsonCommand('POST', attempt.payload), headers: { 'Idempotency-Key': attempt.key } });
      saved();
    } catch {
      setError('Decision could not be confirmed. Retry the same request or refresh the assignment evidence.');
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="Upwork delegation" className="space-y-3 rounded border p-3">
    <h3 className="font-semibold">Upwork delegation</h3>
    {error && <p role="alert">{error}</p>}
    {decision && <>
      <p role="status">{decision.current ? 'Delegation current' : 'Delegation required'}</p>
      {decision.current && <p className="whitespace-pre-wrap break-words">Approved scope: {decision.scope}</p>}
      {!decision.milestone_reference && <p>Verify the Upwork milestone before recording delegation.</p>}
      {decision.can_decide && decision.milestone_reference && <>
        <form aria-label="Approve Upwork delegation" className="space-y-3" onSubmit={event => void recordDecision(event, 'grant')}>
          <fieldset disabled={busy || Boolean(pending)} className="space-y-2">
            <label className="block">Exact client-approved scope<textarea name="scope" className={field} maxLength={5000} required /></label>
            <label className="block">Client consent reference on Upwork<input name="consent_reference" type="url" className={field} required /></label>
            <label className="block">Delegation expiry (UTC)<input name="valid_until" type="datetime-local" className={field} required /></label>
            <label className="block"><input name="reviewed" type="checkbox" required /> I checked the client’s consent for this freelancer and milestone in Upwork.</label>
          </fieldset>
          <button className={button} disabled={busy || pending?.payload.action === 'revoke'}>Approve Upwork delegation</button>
        </form>
        {decision.current && <form onSubmit={event => void recordDecision(event, 'revoke')}>
          <button className={button} disabled={busy || pending?.payload.action === 'grant'}>Revoke Upwork delegation</button>
        </form>}
      </>}
    </>}
  </section>;
}
