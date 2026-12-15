'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Workspace = { verification_available: boolean; review: {
  transfer_reference: string; transferred_at: string; confirmed: boolean;
} | null };

export function UpworkPayoutReview({ organization, project, confirmed }: { organization: string; project: string; confirmed: boolean }) {
  const path = `/finance/upwork-milestones/${project}/payout-review`;
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Workspace>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setWorkspace(value);
    }).catch(() => { if (!controller.signal.aborted) setError('Could not load transfer review evidence.'); });
    return () => controller.abort();
  }, [organization, path, confirmed]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const transfer_reference = new FormData(event.currentTarget).get('transfer_reference');
    setBusy(true);
    setError('');
    try {
      setWorkspace(await scopedRequest<Workspace>(organization, path, jsonCommand('POST', { transfer_reference })));
    } catch {
      setError('Transfer evidence could not be verified for review.');
    } finally { setBusy(false); }
  }

  if (!workspace?.review && !workspace?.verification_available && !error) return null;
  return <section aria-label="Transfer review" className="space-y-2">
    {error && <p role="alert">{error}</p>}
    {workspace?.review ? <p role="status">
      {workspace.review.confirmed ? 'Reviewed transfer confirmed' : 'External transfer verified and awaiting reconciliation'} · {workspace.review.transfer_reference}
    </p> : workspace?.verification_available && <form aria-label="Preserve transfer evidence for review" onSubmit={submit} className="space-y-2">
      <p>If the agency already sent the transfer and normal confirmation is blocked, preserve its verified reference for review.</p>
      <label className="block">Transfer reference for review<input className={field} name="transfer_reference" maxLength={120} required /></label>
      <button className={button} disabled={busy}>Verify transfer for review</button>
    </form>}
  </section>;
}
