'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useCoreAuth } from '@/context/core-auth';
import { jsonCommand, scopedRequest, type Page } from '@/lib/core-http';
import { button, field } from './auth';
import { UpworkPayout } from './upwork-payout';
import { UpworkMilestoneCases } from './upwork-milestone-cases';

type Project = { id: string; contract_reference: string; currency: string };
type Report = { evidence_reference: string; observed_at: string; currency: string; payment_status: 'pending' | 'paid' | 'released';
  paid_minor: string; released_minor: string; settled_minor: string; held_minor: string; available_minor: string;
  refunded_minor: string; fees_minor: string; required_minor: string };
type Settlement = { verification_available: boolean; currency: string; settlement: Report | null;
  funding: { milestone_reference: string; funded_minor: string; required_minor: string; decision: string } | null };

function MilestoneSettlement({ organization, project }: { organization: string; project: string }) {
  const path = `/finance/upwork-milestones/${project}`;
  const [data, setData] = useState<Settlement | null>(null);
  const [caseRevision, setCaseRevision] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Settlement>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setData(value);
    }).catch(() => { if (!controller.signal.aborted) setError('Could not load Upwork milestone evidence.'); });
    return () => controller.abort();
  }, [organization, path]);

  async function reconcile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const evidence_reference = new FormData(event.currentTarget).get('evidence_reference');
    setError('');
    setBusy(true);
    try {
      setData(await scopedRequest<Settlement>(organization, path, jsonCommand('POST', { evidence_reference })));
    } catch {
      setError('Upwork evidence could not be verified. The last confirmed figures are shown below.');
    } finally {
      setBusy(false);
    }
  }

  const report = data?.settlement;
  const funding = data?.funding;
  return <div className="space-y-3">
    {error && <p role="alert">{error}</p>}
    {funding && <p>Milestone {funding.milestone_reference} · Last funding observation {data.currency} {funding.funded_minor} of {funding.required_minor} minor units · {funding.decision.replaceAll('_', ' ')}</p>}
    {data && !funding && <p>Verify the milestone funding record before reconciling settlement.</p>}
    {data && !report && <p>No settlement report has been verified.</p>}
    {report && <>
      <p role="status">Payment {report.payment_status} · Verified as of <time dateTime={report.observed_at}>{new Date(report.observed_at).toLocaleString()}</time></p>
      <dl className="grid gap-2 sm:grid-cols-2">
        {([
          ['Client payment', report.paid_minor], ['Released by Upwork', report.released_minor], ['Settled', report.settled_minor],
          ['Held', report.held_minor], ['Available to the agency', report.available_minor], ['Refunded to the client', report.refunded_minor],
          ['Fees', report.fees_minor],
        ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{report.currency} {value} minor units</dd></div>)}
      </dl>
      <p>Evidence reference {report.evidence_reference}</p>
    </>}
    {data?.verification_available ? <form aria-label="Verify Upwork settlement" onSubmit={reconcile} className="space-y-2">
      <label className="block">Upwork settlement evidence reference<input name="evidence_reference" className={field} required maxLength={120} /></label>
      <button className={button} disabled={busy}>Verify Upwork settlement</button>
    </form> : funding && <p>Awaiting approved Upwork settlement access.</p>}
    <UpworkMilestoneCases organization={organization} project={project} changed={() => setCaseRevision(value => value + 1)} />
    <UpworkPayout key={caseRevision} organization={organization} project={project} settlement={report?.evidence_reference} />
  </div>;
}

export function UpworkSettlementWorkspace() {
  const { user } = useCoreAuth();
  const organization = user?.organization_id ?? '';
  const [page, setPage] = useState(1);
  const [project, setProject] = useState('');
  const [stored, setStored] = useState<{ key: string; data: Page<Project> } | null>(null);
  const [error, setError] = useState('');
  const key = JSON.stringify([user?.id, organization, page]);
  const data = stored?.key === key ? stored.data : null;

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Page<Project>>(organization, `/finance/upwork-milestones?page=${page}`, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setStored({ key, data: value });
    }).catch(() => { if (!controller.signal.aborted) setError(key); });
    return () => controller.abort();
  }, [organization, key, page]);

  return <section aria-label="Upwork milestone settlement" className="space-y-3 rounded border p-4">
    <h2 className="text-xl font-semibold">Upwork milestone settlement</h2>
    {error === key ? <p role="alert">Could not load Upwork contracts.</p> : data ? <>
      {data.total ? <label className="block">Upwork contract<select className={field} value={project} onChange={event => setProject(event.target.value)}>
        <option value="">Choose an Upwork contract</option>
        {data.items.map(item => <option key={item.id} value={item.id}>{item.contract_reference} · {item.currency}</option>)}
      </select></label> : <p>No Upwork contract projects yet.</p>}
      {data.total > data.limit && <div className="flex gap-3">
        <button className={button} disabled={page === 1} onClick={() => { setProject(''); setPage(page - 1); }}>Previous Upwork contracts</button>
        <button className={button} disabled={page * data.limit >= data.total} onClick={() => { setProject(''); setPage(page + 1); }}>Next Upwork contracts</button>
      </div>}
      {data.items.some(item => item.id === project) && <MilestoneSettlement key={key + project} organization={organization} project={project} />}
    </> : <p role="status">Loading Upwork contracts…</p>}
  </section>;
}
