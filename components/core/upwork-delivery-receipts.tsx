'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useCoreAuth } from '@/context/core-auth';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Workspace = {
  target: { version: number; sha256: string; milestone_reference: string; submission_reference: string | null } | null;
  latest: { decision: 'submitted' | 'revision_requested' | 'accepted'; version: number; submission_reference: string; occurred_at: string } | null;
  verification_available: boolean;
};
const decisionLabel = { submitted: 'Submission confirmed', revision_requested: 'Client requested changes', accepted: 'Client accepted' };

export function UpworkDeliveryReceipts({ record, saved }: { record: string; saved: () => void }) {
  const { user } = useCoreAuth();
  const organization = user?.organization_id;
  const path = `/upwork/proposals/${record}/contract-project/delivery`;
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Workspace>(organization, path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setWorkspace(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Upwork delivery evidence could not be loaded.');
    });
    return () => controller.abort();
  }, [organization, path]);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace?.target) return;
    const submission_reference = new FormData(event.currentTarget).get('submission_reference');
    setBusy(true);
    setError('');
    try {
      await scopedRequest(organization, path, jsonCommand('POST', { submission_reference, version: workspace.target.version }));
      saved();
    } catch {
      setError('Upwork evidence could not be confirmed. Refresh delivery before retrying.');
    } finally {
      setBusy(false);
    }
  }

  const target = workspace?.target;
  const latest = workspace?.latest;
  const label = target?.submission_reference ? 'Verify Upwork client decision' : 'Verify Upwork submission';
  return <section aria-label="Upwork workroom evidence" className="space-y-2 rounded border p-3">
    <h3 className="font-semibold">Upwork workroom evidence</h3>
    {error && <p role="alert">{error}</p>}
    {latest && <p role="status">{decisionLabel[latest.decision]} in Upwork for version {latest.version} · <time dateTime={latest.occurred_at}>{new Date(latest.occurred_at).toLocaleString()}</time></p>}
    {!latest && workspace && <p>No Upwork submission confirmed.</p>}
    {target && <p className="break-all">Version {target.version} · Milestone {target.milestone_reference} · SHA-256 {target.sha256}</p>}
    {target && workspace?.verification_available && <form aria-label={label} className="space-y-2" onSubmit={verify}>
      <label className="block">Upwork submission reference<input className={field} name="submission_reference" required maxLength={120}
        defaultValue={target.submission_reference ?? ''} readOnly={Boolean(target.submission_reference)} /></label>
      <button className={button} disabled={busy}>{label}</button>
    </form>}
    {workspace && !workspace.verification_available && <p>Awaiting approved Upwork workroom access.</p>}
  </section>;
}
