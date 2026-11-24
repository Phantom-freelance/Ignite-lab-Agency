'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useCoreAuth } from '@/context/core-auth';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import type { FundingReports } from '@/lib/funding-contract';
import type { FundingEvidence } from '@/lib/funding-evidence-contract';
import type { RoutePage } from '@/lib/payment-route-contract';
import { button, field } from './auth';

const labels = {
  collect: 'Record verified collection',
  reconfirm_collect: 'Reconfirm collection evidence',
  settle: 'Record verified settlement',
  refund: 'Record verified refund',
  dispute_open: 'Record opened dispute',
  dispute_close: 'Record resolved dispute',
  payout_authorize: 'Authorize freelancer payout',
  payout_paid: 'Record completed freelancer transfer',
} as const;

type Action = keyof typeof labels;
type FinanceEntry = {
  id: string; revision: number; kind: Action; amount_minor: string; currency: string;
  parent_id: string | null; account_reference: string; external_reference: string | null;
  evidence: string; note: string; observed_at: string; beneficiary_reference: string | null;
  report_id?: string;
};
type FinanceView = {
  view: 'staff' | 'client'; currency: string; quote_minor: string;
  client_finance: {
    payment_status: 'pending' | 'paid' | 'released'; collected_minor: string;
    refunded_minor: string; net_minor: string; settled_minor: string;
    due_minor: string; available_minor?: string; disputed: boolean; needs_review?: boolean;
  };
  revision?: number; events?: FinanceEntry[]; payout_state?: string;
  accepted_delivery_id?: string | null; payout_authorization?: FinanceEntry | null;
};
type Pending = { action: Action; body: Record<string, unknown>; key: string };

function money(value: string, currency: string) {
  const n = BigInt(value);
  const minorPerMajor = BigInt(100);
  return new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'code' })
    .formatToParts(n / minorPerMajor)
    .map(part => part.type === 'fraction' ? String(n % minorPerMajor).padStart(2, '0') : part.value).join('');
}

function useScopedData<T>(path: string | null, refresh: number) {
  const { user } = useCoreAuth();
  const org = user?.organization_id;
  const key = JSON.stringify([path, refresh, org, user?.id, user?.aal, user?.roles]);
  const [stored, setStored] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!org || !path) return;
    let current = true;
    scopedRequest<T>(org, path).then(data => {
      if (current) setStored({ key, data });
    }).catch(error => {
      if (current) setStored({ key, error: error instanceof Error ? error.message : 'Unable to load this record.' });
    });
    return () => { current = false; };
  }, [org, path, key]);
  return stored?.key === key ? stored : undefined;
}

function RecordFinance({ projectId, view, saved }: {
  projectId: string; view: FinanceView; saved: () => void;
}) {
  const { user } = useCoreAuth();
  const [action, setAction] = useState<Action>('collect');
  const [report, setReport] = useState('');
  const [parent, setParent] = useState('');
  const [route, setRoute] = useState('');
  const [evidence, setEvidence] = useState('');
  const [observed, setObserved] = useState('');
  const [note, setNote] = useState('');
  const [reference, setReference] = useState('');
  const [beneficiary, setBeneficiary] = useState('');
  const [amount, setAmount] = useState('');
  const [available, setAvailable] = useState('');
  const [outcome, setOutcome] = useState('won');
  const [attested, setAttested] = useState(false);
  const [pending, setPending] = useState<Pending>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const collect = action === 'collect';
  const reconfirm = action === 'reconfirm_collect';
  const approvePayout = action === 'payout_authorize';
  const payPayout = action === 'payout_paid';
  const closeDispute = action === 'dispute_close';
  const selectedEntry = view.events?.find(entry => entry.id === parent);
  const reportId = reconfirm ? selectedEntry?.report_id : report;
  const reportResult = useScopedData<FundingReports>(collect ? `/finance/projects/${projectId}/reports?limit=100` : null, view.revision ?? 0);
  const routeResult = useScopedData<RoutePage>(collect ? '/finance/payment-routes?limit=100' : null, view.revision ?? 0);
  const claimResult = useScopedData<FundingEvidence>(reportId && (collect || reconfirm)
    ? `/finance/projects/${projectId}/reports/${reportId}/evidence?limit=1` : null, view.revision ?? 0);
  const claim = claimResult?.data;
  const selectedRoutes = routeResult?.data?.items.filter(r => r.source_label.toLowerCase() === 'stripe'
    && r.declaration_current && r.latest.intended_currencies.includes(view.currency)
    && (!claim || r.account_reference === claim.report.account_reference));
  const parentEntries = view.events?.filter(entry=>entry.kind===(closeDispute?'dispute_open':'collect'));
  const requiresParent = !collect && !approvePayout && !payPayout;
  const needsReference = !collect && !reconfirm && !approvePayout;
  const requiresAmount = action === 'settle' || action === 'refund' || payPayout;
  const ready = attested && (!(collect || reconfirm) || Boolean(claim && !claim.held))
    && (!collect || Boolean(route && selectedRoutes?.some(r => r.latest.id === route)))
    && (!requiresParent || Boolean(selectedEntry))
    && (!approvePayout || Boolean(view.accepted_delivery_id && view.payout_state === 'not_authorized'
      && view.client_finance.payment_status === 'released'))
    && (!payPayout || Boolean(view.payout_authorization && view.payout_state === 'authorized'
      && view.client_finance.payment_status === 'released'));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || (!pending && !ready)) return;
    setBusy(true);
    setError('');
    try {
      let command = pending;
      if (!command) {
        const body: Record<string, unknown> = {
          expected_revision: view.revision, evidence, note, independently_verified: true,
          observed_at: new Date(observed).toISOString(),
        };
        if (collect || reconfirm) {
          body.claim_version = claim?.current_claim.version;
          body.hold_version = claim?.hold_version;
        }
        if (collect) Object.assign(body, { report_id: report, route_version_id: route });
        if (requiresParent) body.parent_id = parent;
        if (needsReference) body.external_reference = closeDispute ? selectedEntry?.external_reference : reference;
        if (requiresAmount) body.amount_minor = amount;
        if (action === 'settle') body.available_minor = available;
        if (closeDispute) body.outcome = outcome;
        if (approvePayout || payPayout) body.beneficiary_reference = beneficiary;
        if (approvePayout) Object.assign(body, { delivery_event_id: view.accepted_delivery_id, payout_account_reference: reference });
        if (payPayout) body.parent_id = view.payout_authorization?.id;
        command = { action, body, key: crypto.randomUUID() };
        setPending(command);
      }
      await scopedRequest(user?.organization_id, `/projects/${projectId}/finance/${command.action}`, {
        ...jsonCommand('POST', command.body), headers: { 'Idempotency-Key': command.key },
      });
      saved();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Unable to record financial evidence.');
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} aria-label="Record financial evidence" className="space-y-3 rounded border p-4">
    <fieldset disabled={busy || Boolean(pending)} className="min-w-0 space-y-3">
      <label className="block">Financial action
        <select className={field} value={action} onChange={e=>{
          setAction(e.target.value as Action); setParent(''); setReference(''); setAmount(''); setAvailable(''); setAttested(false);
        }}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
      </label>
      {collect && <>
        <label className="block">Funding report
          <select className={field} value={report} required onChange={e=>{setReport(e.target.value);setRoute('');}}>
            <option value="">Select a Stripe payment report</option>
            {reportResult?.data?.items.filter(r=>r.source_label.toLowerCase()==='stripe').map(r=>
              <option key={r.id} value={r.id}>{r.external_reference} · {r.currency} {r.amount_text}</option>)}
          </select>
        </label>
        <label className="block">Current processor account declaration
          <select className={field} value={route} required onChange={e=>setRoute(e.target.value)}>
            <option value="">Select a matching Stripe account</option>
            {selectedRoutes?.map(r=><option key={r.id} value={r.latest.id}>{r.account_reference} · version {r.latest.version}</option>)}
          </select>
        </label>
      </>}
      {requiresParent && <label className="block">{closeDispute?'Open dispute record':'Original collection record'}
        <select className={field} value={parent} required onChange={e=>setParent(e.target.value)}>
          <option value="">Select a ledger entry</option>
          {parentEntries?.map(entry=><option key={entry.id} value={entry.id}>
            {entry.external_reference} · {money(entry.amount_minor,entry.currency)}
          </option>)}
        </select>
      </label>}
      {claim && <p>Current claim {claim.current_claim.currency} {claim.current_claim.amount_text}.
        {claim.held?' An evidence hold blocks the action.':` Claim version ${claim.current_claim.version}, hold version ${claim.hold_version}.`}</p>}
      {(reportResult?.error || routeResult?.error || claimResult?.error) &&
        <p role="alert">{reportResult?.error || routeResult?.error || claimResult?.error}</p>}
      {approvePayout && <p>The server uses the fee on the accepted assignment. The recipient alias must identify the assigned freelancer in the chosen transfer account.</p>}
      {payPayout && view.payout_authorization && <p>Authorized fee {money(view.payout_authorization.amount_minor,view.currency)}.
        Confirm the same amount and beneficiary alias from the transfer receipt.</p>}
      {closeDispute && <label className="block">Dispute result
        <select className={field} value={outcome} onChange={e=>setOutcome(e.target.value)}>
          <option value="won">Won</option><option value="lost">Lost, with full refund recorded</option>
        </select>
      </label>}
      {((needsReference && !closeDispute) || approvePayout) && <label className="block">
        {approvePayout?'Transfer account alias':'Provider evidence reference'}
        <input className={field} required maxLength={200} value={reference} onChange={e=>setReference(e.target.value)}/>
      </label>}
      {(approvePayout || payPayout) && <label className="block">Beneficiary account alias
        <input className={field} required maxLength={200} value={beneficiary} onChange={e=>setBeneficiary(e.target.value)}/>
      </label>}
      {requiresAmount && <label className="block">Verified amount in minor units
        <input className={field} required inputMode="numeric" pattern="[1-9][0-9]{0,15}" value={amount} onChange={e=>setAmount(e.target.value)}/>
      </label>}
      {action==='settle' && <label className="block">Verified available amount after fees in minor units
        <input className={field} required inputMode="numeric" pattern="0|[1-9][0-9]{0,15}" value={available}
          onChange={e=>setAvailable(e.target.value)}/>
      </label>}
      <label className="block">Evidence URL<input className={field} type="url" required maxLength={2000} value={evidence} onChange={e=>setEvidence(e.target.value)}/></label>
      <label className="block">Time checked (local)<input className={field} type="datetime-local" step={1} required value={observed} onChange={e=>setObserved(e.target.value)}/></label>
      <label className="block">Private review note<textarea className={field} required maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <label className="block"><input type="checkbox" required checked={attested} onChange={e=>setAttested(e.target.checked)}/> I independently checked the referenced evidence, amount, account and action.</label>
    </fieldset>
    <button className={button} disabled={busy || (!pending && !ready)}>{pending?'Retry the same record':labels[action]}</button>
    {error && <p role="alert">{error} Reload the ledger before changing a rejected or uncertain submission.</p>}
  </form>;
}


type CheckoutState = {
  configured: boolean;
  can_attach?: boolean;
  live_mode?: boolean;
  status?: string;
  session_id?: string | null;
  checkout_url?: string | null;
  project_id?: string;
  organization_id?: string;
  quote_id?: string;
  amount_minor?: string;
  currency?: string;
  account_reference?: string;
  events?: { id: string; kind: string; outcome: string; received_at: string }[];
};

function CheckoutWorkspace({projectId, changed, refresh}: {projectId: string; changed: () => void; refresh: number}) {
  const {user}=useCoreAuth();
  const path=`/projects/${projectId}/finance/checkout`;
  const current=useScopedData<CheckoutState>(path,refresh);
  const [sessionId,setSessionId]=useState('');
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState('');
  const admin=user?.roles.some(role=>role==='owner'||role==='finance');
  const data=current?.data;

  async function attach(event: FormEvent) {
    event.preventDefault();
    if (!data?.can_attach || busy) return;
    setBusy(true);
    setFeedback('');
    try {
      await scopedRequest(user?.organization_id,path,jsonCommand('POST',{session_id:sessionId}));
      setSessionId('');
      changed();
    } catch(error) {
      setFeedback(error instanceof Error?error.message:'Could not attach this session.');
    } finally { setBusy(false); }
  }

  async function reconcile(eventId: string) {
    setBusy(true);
    setFeedback('');
    try {
      const result=await scopedRequest<{outcome:string}>(user?.organization_id,path+'-reconcile',
        jsonCommand('POST',{event_id:eventId}));
      setFeedback(`Processor event ${result.outcome.replaceAll('_',' ')}.`);
      changed();
    } catch(error) {
      setFeedback(error instanceof Error?error.message:'Could not reconcile this event.');
    } finally { setBusy(false); }
  }

  if (current?.error) return <p role="alert">Checkout: {current.error}</p>;
  if (!data) return <p role="status">Loading processor status…</p>;
  if (!data.configured) return <p>Stripe Checkout requires a configured processor account for this organization.</p>;
  return <section aria-label="Direct checkout evidence" className="space-y-3 rounded border p-3">
    <h3 className="font-semibold">Stripe Checkout</h3>
    <p>{data.live_mode?'Live account':'Test account. Test receipts cannot credit client balances.'} · {data.status?.replaceAll('_',' ')}</p>
    {data.checkout_url && data.live_mode && <p className="break-all">
      <a className="underline" href={data.checkout_url} target="_blank" rel="noreferrer">Open verified Stripe Checkout link</a>
      {' '}Share this link yourself through the authorized client channel.
    </p>}
    {data.can_attach && data.amount_minor && data.currency && <form onSubmit={attach} className="space-y-2">
      <p>Reference the existing Stripe session for {money(data.amount_minor,data.currency)}.
        The Stripe account, full amount, currency and accepted quote must match.</p>
      <details className="break-all"><summary>Required session references</summary>
        <p>Account: {data.account_reference}</p>
        <p>Client reference and novesix_project_id: {data.project_id}</p>
        <p>novesix_org_id: {data.organization_id}</p><p>novesix_quote_id: {data.quote_id}</p>
      </details>
      <label className="block">Stripe Checkout session ID
        <input className={field} value={sessionId} onChange={e=>setSessionId(e.target.value)}
          required maxLength={200} pattern="cs_(test|live)_[A-Za-z0-9]+"/>
      </label>
      <button className={button} disabled={busy}>Verify and attach session</button>
    </form>}
    {Boolean(data.events?.length) && <details>
      <summary>Received processor events</summary>
      {data.events?.map(event=><div className="break-words" key={event.id}>
        {event.kind} · {event.id} · {event.outcome.replaceAll('_',' ')}
        {admin && event.outcome==='waiting_for_attachment' &&
          <button className="ml-2 underline" disabled={busy} onClick={()=>void reconcile(event.id)}>Reprocess stored event</button>}
      </div>)}
    </details>}
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}

export function FinanceWorkspace({ projectId }: { projectId: string }) {
  const { user } = useCoreAuth();
  const [refresh, setRefresh] = useState(0);
  const [before, setBefore] = useState<number>();
  const allowed = user?.roles.some(r=>['owner','finance','client'].includes(r));
  const view = useScopedData<FinanceView>(allowed ? `/projects/${projectId}/finance?limit=100` : null, refresh);
  const older = useScopedData<FinanceView>(allowed && before ? `/projects/${projectId}/finance?limit=100&before=${before}` : null, refresh);
  if (!allowed) return user?.roles.includes('va')
    ? <CheckoutWorkspace key={JSON.stringify([projectId,user.id,user.organization_id])} projectId={projectId}
        changed={()=>setRefresh(n=>n+1)} refresh={refresh}/>
    : null;
  const data = view?.data;
  const entries = older?.data?.events ?? data?.events;
  const totals = data?.client_finance;
  const reload = () => { setBefore(undefined); setRefresh(n=>n+1); };
  return <section aria-label="Project finances" className="space-y-3 rounded border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Client payment</h2>
      <button className="underline" onClick={reload}>Reload financial records</button>
    </div>
    {view?.error ? <p role="alert">{view.error}</p> : !data || !totals ? <p role="status">Loading financial records…</p> : <>
      <p role="status">Payment {totals.disputed ? 'in dispute' : totals.payment_status === 'released' ? 'settled' : totals.payment_status}.</p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([['Accepted quote', data.quote_minor],['Net collected', totals.net_minor],['Settled', totals.settled_minor],['Outstanding', totals.due_minor]] as const)
          .map(([label,value])=><div key={label}><dt>{label}</dt><dd>{money(value,data.currency)}</dd></div>)}
      </dl>
      {totals.refunded_minor !== '0' && <p>Refunded {money(totals.refunded_minor,data.currency)}.</p>}
      {data.view==='staff' && <>
        <CheckoutWorkspace key={JSON.stringify([projectId,user?.id,user?.organization_id])}
          projectId={projectId} changed={reload} refresh={refresh}/>
        {totals.needs_review && <p role="alert">A funding report changed or is on hold. Reconcile its evidence before proceeding.</p>}
        {totals.available_minor && <p>Verified available after fees and later refunds: {money(totals.available_minor,data.currency)}.</p>}
        <p>Freelancer payout {data.payout_state?.replaceAll('_',' ')}.</p>
        <p>Record completed provider actions or a separate payout authorization here. Recording evidence does not move funds.</p>
        <RecordFinance key={JSON.stringify([user?.id,user?.organization_id,projectId,refresh,data.revision])}
          projectId={projectId} view={{...data,events:entries}} saved={reload}/>
        <h3 className="font-semibold">Financial history</h3>
        {entries?.map(entry=><details key={entry.id} className="break-words rounded border p-2">
          <summary>{labels[entry.kind]} · {money(entry.amount_minor,entry.currency)}</summary>
          <p>{entry.note}</p><p>Verified {new Date(entry.observed_at).toLocaleString()}</p>
          <p>Account {entry.account_reference} {entry.external_reference && `· ${entry.external_reference}`}</p>
          <p>{entry.evidence}</p>
        </details>)}
        {older?.error && <p role="alert">{older.error}</p>}
        <div className="flex flex-wrap gap-3">
          {before && <button className="underline" onClick={()=>setBefore(undefined)}>Latest financial records</button>}
          {entries?.length === 100 && (!before || older?.data) &&
            <button className="underline" onClick={()=>setBefore(entries.at(-1)?.revision)}>Older financial records</button>}
        </div>
      </>}
    </>}
  </section>;
}
