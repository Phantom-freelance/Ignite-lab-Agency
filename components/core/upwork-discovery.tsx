'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useCoreAuth } from '@/context/core-auth';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Approval = { version: number; current: boolean; enabled: boolean; tenant_id: string; expires_at: string; daily_search_cap: number };
type Opportunity = {
  record_id: string; provider_job_id: string; title: string; captured_at: string; expires_at: string; revision: number;
  job: { type: string; currency: string | null; budget_min: string | null };
  evaluation: { decision: string; reason_codes: string[]; budget: { aud_minor_floor: string | null } | null };
};
type Discovery = { configured: boolean; can_configure: boolean; approval: Approval | null; items: Opportunity[] };
type SearchResponse = { search_id: string; items: { record_id: string }[] };

function ApprovalForm({ approval, saved }: { approval: Approval | null; saved: () => void }) {
  const { user } = useCoreAuth();
  const [tenant, setTenant] = useState(approval?.tenant_id ?? '');
  const [cap, setCap] = useState(approval?.daily_search_cap?.toString() ?? '');
  const [expiry, setExpiry] = useState('');
  const [evidence, setEvidence] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await scopedRequest(user?.organization_id,'/upwork/discovery/approval',jsonCommand('POST',{
        expected_version:approval?.version??0,tenant_id:tenant,enabled,daily_search_cap:Number(cap),
        evidence,expires_at:new Date(expiry).toISOString()
      }));
      saved();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Approval could not be saved.');
    } finally { setBusy(false); }
  }

  return <details className="rounded border p-3">
    <summary className="cursor-pointer font-semibold">Review Upwork discovery approval</summary>
    <form onSubmit={save} aria-label="Upwork discovery approval" className="mt-3">
      <fieldset disabled={busy} className="space-y-3">
        <p>Record the approval for this agency’s user-initiated search. Enter an evidence link without credentials.</p>
        <label className="block">Upwork organization ID
          <input className={field} value={tenant} onChange={e=>setTenant(e.target.value)} required
            pattern="[0-9]{1,40}" readOnly={Boolean(approval)}/>
        </label>
        <label className="block">Daily search limit
          <input className={field} type="number" step={1} min={0} max={40000} value={cap} onChange={e=>setCap(e.target.value)} required/>
        </label>
        <label className="block">Approval evidence URL
          <input className={field} type="url" value={evidence} onChange={e=>setEvidence(e.target.value)} required maxLength={2000}/>
        </label>
        <label className="block">Approval expiry (local)
          <input className={field} type="datetime-local" value={expiry} onChange={e=>setExpiry(e.target.value)} required/>
        </label>
        <label className="block"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>
          {' '}Enable discovery with this documented approval. Leave unchecked to pause.</label>
        <button className={button}>Save discovery approval</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  </details>;
}

function SearchForm({ disabled, stored }: { disabled: boolean; stored: () => void }) {
  const { user } = useCoreAuth();
  const [expression, setExpression] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState<{ expression: string; key: string }>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  async function search(event: FormEvent) {
    event.preventDefault();
    if (busy || disabled) return;
    const request=attempt??{expression,key:crypto.randomUUID()};
    setAttempt(request);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result=await scopedRequest<SearchResponse>(user?.organization_id,'/upwork/discovery/search',{
        ...jsonCommand('POST',{expression:request.expression}),headers:{'Idempotency-Key':request.key},
      });
      setNotice(`${result.items.length} Upwork results recorded.`);
      setAttempt(undefined);
      stored();
    } catch(problem) {
      setError(problem instanceof Error ? problem.message : 'Search did not complete.');
    } finally { setBusy(false); }
  }
  return <form onSubmit={search} aria-label="Search approved Upwork account" className="space-y-2">
    <label className="block">Upwork search terms
      <input className={field} value={expression} onChange={e=>setExpression(e.target.value)} required maxLength={160}
        disabled={busy || disabled || Boolean(attempt)}/>
    </label>
    <div className="flex flex-wrap gap-3">
      <button className={button} disabled={busy || disabled}>{attempt?'Check previous search':'Search Upwork'}</button>
      {attempt && <button type="button" className="underline" disabled={busy} onClick={()=>{
        setAttempt(undefined);setError('');
      }}>Prepare a new search</button>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

const reasons: Record<string,string> = {
  below_aud_floor:'Below the AUD minimum',
  meets_aud_floor:'Meets the AUD budget floor',
  hourly_automation_disabled:'Hourly proposals require review',
  missing_fx:'Conversion evidence is missing',
  stale_fx:'Conversion evidence has expired',
  invalid_fx:'Conversion evidence is invalid',
  missing_policy:'Screening policy is missing',
  invalid_budget_range:'No unambiguous fixed-price amount',
  unsupported_currency:'Currency is missing or unsupported',
  unknown_job_type:'Contract type needs review',
  employee_capacity_risk_and_permission_checks_pending:'Employee, risk, capacity and permissions require further assessment',
  automation_paused:'Submission automation is paused',
};

export function UpworkDiscoveryLink() {
  const { user }=useCoreAuth();
  return user?.roles.some(role=>role==='owner'||role==='va')
    ? <Link href="/dashboard/upwork" className="underline">Upwork discovery</Link> : null;
}

export function UpworkDiscovery() {
  const { user } = useCoreAuth();
  const [revision, setRevision] = useState(0);
  const [before, setBefore] = useState<string>();
  const [stored, setStored] = useState<{ key: string; value?: Discovery; error?: string }>();
  const allowed = user?.roles.some(role=>role==='owner'||role==='va');
  const org = user?.organization_id;
  const identity = JSON.stringify([org,user?.id,user?.roles,user?.aal]);
  const key = JSON.stringify([identity, revision, before]);
  useEffect(() => {
    let current = true;
    if (allowed && org) {
      scopedRequest<Discovery>(org,'/upwork/discovery?limit=20'+(before?'&before='+before:''))
        .then(value=>{if(current)setStored({key,value});})
        .catch(problem=>{if(current)setStored({key,error:problem instanceof Error?problem.message:'Unable to load opportunities.'});});
    }
    return ()=>{current=false;};
  }, [allowed, org, key, before]);
  const data = stored?.key===key?stored.value:undefined;
  const error = stored?.key===key?stored.error:undefined;
  useEffect(() => {
    if (!data?.items.length) return;
    const firstExpiry = Math.min(...data.items.map(item => Date.parse(item.expires_at)));
    if (!Number.isFinite(firstExpiry)) return;
    const refresh = () => { if (Date.now() >= firstExpiry) setRevision(number => number + 1); };
    const timeout = window.setTimeout(refresh, Math.max(0, firstExpiry - Date.now() + 100));
    window.addEventListener('focus', refresh);
    return () => { window.clearTimeout(timeout); window.removeEventListener('focus', refresh); };
  }, [data]);
  const reload = ()=>{setBefore(undefined);setRevision(n=>n+1);};
  if(!allowed)return <p role="alert">Upwork discovery requires owner or VA access.</p>;
  return <section aria-label="Upwork discovery" className="space-y-4">
    <h1 className="text-3xl font-bold">Upwork discovery</h1>
    <Link href="/dashboard" className="underline">Back to requests</Link>
    <p>Search one page through an approved agency account and review saved opportunities. This workspace screens budgets. Proposal submission is unavailable here.</p>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading discovery…</p> : <>
      <p>{data.approval?.current?'Owner discovery declaration is current.':'Discovery approval is missing, paused or expired.'}
        {' '}{data.configured?'Account transport configured.':'Provider account connection is unavailable.'}</p>
      {data.can_configure && <ApprovalForm key={identity+':'+(data.approval?.version??0)} approval={data.approval} saved={reload}/>}
    </>}
    <SearchForm key={identity} disabled={!data?.configured||!data.approval?.current} stored={reload}/>
    {data && <>
      <h2 className="text-xl font-semibold">Saved opportunities</h2>
      {!data.items.length && <p>No opportunities on this page.</p>}
      {data.items.map(item=><article key={item.record_id} className="space-y-1 break-words rounded border bg-white p-3">
        <h3 className="font-semibold"><Link className="underline" href={`/dashboard/orders/${item.record_id}`}>{item.title}</Link></h3>
        <p>Provider record {item.provider_job_id} · Version {item.revision} · {new Date(item.captured_at).toLocaleString()}</p>
        <p>Original budget {item.job.budget_min&&item.job.currency?`${item.job.currency} ${item.job.budget_min}`:'requires review'}.
          {item.evaluation.budget?.aud_minor_floor!=null && ` AUD screening value in cents: ${item.evaluation.budget.aud_minor_floor}.`}</p>
        <ul>{item.evaluation.reason_codes.map(reason=><li key={reason}>{reasons[reason]??reason.replaceAll('_',' ')}</li>)}</ul>
        <Link className="underline" href={`/dashboard/upwork/${item.record_id}`}>Prepare proposal</Link>
      </article>)}
      {before && <button className="mr-4 underline" onClick={reload}>First page</button>}
      {data.items.length===20 && <button className="underline" onClick={()=>setBefore(data.items.at(-1)?.record_id)}>Next page</button>}
    </>}
  </section>;
}
