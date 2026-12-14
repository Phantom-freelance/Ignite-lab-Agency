'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Workspace = { verification_available: boolean; cases: {
  case_reference: string; evidence_reference: string; state: 'refund_requested' | 'disputed' | 'resolved'; occurred_at: string;
}[] };
const stateLabel = { refund_requested: 'Refund requested', disputed: 'Dispute open', resolved: 'Case resolved' };

export function UpworkMilestoneCases({ organization, project, changed }: { organization: string; project: string; changed: () => void }) {
  const path = `/finance/upwork-milestones/${project}/cases`;
  const [data, setData] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Workspace>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setData(value);
    }).catch(() => { if (!controller.signal.aborted) setError('Could not load Upwork cases.'); });
    return () => controller.abort();
  }, [organization, path]);

  async function reconcile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const case_reference = new FormData(event.currentTarget).get('case_reference');
    setError('');
    setBusy(true);
    try {
      setData(await scopedRequest<Workspace>(organization, path, jsonCommand('POST', { case_reference })));
      changed();
    } catch {
      setError('Upwork case evidence could not be verified.');
    } finally { setBusy(false); }
  }

  const blocked = data?.cases.some(item => item.state !== 'resolved');
  return <section aria-label="Upwork milestone cases" className="space-y-2 border-t pt-3">
    <h3 className="font-semibold">Refund requests and disputes</h3>
    {error && <p role="alert">{error}</p>}
    {blocked && <p role="status">Payout suspended while a case is open.</p>}
    {data && !data.cases.length && <p>No verified Upwork cases recorded.</p>}
    {data?.cases.length ? <ul className="space-y-1">
      {data.cases.map(item => <li key={item.case_reference} className="break-words">
        {stateLabel[item.state]} · {item.case_reference} · <time dateTime={item.occurred_at}>{new Date(item.occurred_at).toLocaleString()}</time>
      </li>)}
    </ul> : null}
    {data?.verification_available ? <form aria-label="Verify Upwork case" className="space-y-2" onSubmit={reconcile}>
      <label className="block">Upwork case reference<input name="case_reference" className={field} required maxLength={120} /></label>
      <button className={button} disabled={busy}>Verify Upwork case</button>
    </form> : data && <p>Awaiting approved Upwork case verification.</p>}
  </section>;
}
