'use client';
import { useEffect, useState } from 'react';
import { useCoreAuth } from '@/context/core-auth';
import { scopedRequest } from '@/lib/core-http';

interface EvaluationHistory {
  evaluations: { id: string; created_at: string; policy_version: number | null; result: {
    decision: 'not_applicable' | 'budget_qualified' | 'rejected' | 'review_required'; reason_codes: string[];
    budget: { original: unknown; aud_minor_floor: string | null; fx_evidence?: unknown } | null;
  } }[];
  drafts: { id: string; version: number; state: string; draft: { text: string; model: string; prompt_version: string } }[];
  job: { state: string; attempts: number; max_attempts: number; last_error_code: string | null } | null;
}
const decisions = { not_applicable: 'Direct inquiry for VA review', budget_qualified: 'Budget threshold met; VA checks required', rejected: 'Below the configured budget threshold', review_required: 'VA review required' };
const reasons: Record<string, string> = {
  direct_inquiry_requires_va_review: 'The VA reviews direct inquiries.', missing_job_budget: 'Job budget details are missing.',
  hourly_automation_disabled: 'Hourly jobs require manual review.', unknown_job_type: 'The job pricing type needs review.',
  unsupported_currency: 'This currency needs manual review.', invalid_budget_range: 'The budget or range needs correction.',
  missing_fx: 'No approved currency rate is available.', invalid_fx: 'The currency-rate evidence needs review.', stale_fx: 'The currency rate has expired or is not yet valid.',
  missing_policy: 'The organization has no screening policy.', invalid_policy: 'The screening policy needs correction.',
  below_aud_floor: 'The lower budget is below the configured AUD minimum.', meets_aud_floor: 'The lower budget meets the configured AUD minimum.',
  employee_capacity_risk_and_permission_checks_pending: 'Employee suitability, availability, risk and marketplace permissions still require checks.',
  automation_paused: 'Automatic applications are paused.', ai_generation_disabled: 'AI draft generation is unavailable.',
};
export function EvaluationPanel({ recordId, refresh }: { recordId: string; refresh: () => void }) {
  const { user } = useCoreAuth();
  const [stored, setStored] = useState<{ key: string; data: EvaluationHistory } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const key = JSON.stringify([user?.id, user?.organization_id, user?.roles, recordId]);
  useEffect(() => {
    let active = true;
    scopedRequest<EvaluationHistory>(user?.organization_id, `/tasks/${encodeURIComponent(recordId)}/evaluation`)
      .then((data) => { if (active) setStored({ key, data }); })
      .catch((error) => { if (active) setFailure({ key, message: error.message }); });
    return () => { active = false; };
  }, [key, recordId, user?.organization_id]);
  const data = stored?.key === key ? stored.data : null;
  return <section className="space-y-3 rounded border bg-white p-4" aria-label="Inquiry evaluation">
    <h2 className="font-semibold">Inquiry evaluation</h2>
    <p>Budget screening supports VA review. Applications and client commitments require separate approval and confirmation.</p>
    <button type="button" className="underline" onClick={refresh}>Refresh evaluation</button>
    {failure?.key === key ? <p role="alert" className="text-red-700">{failure.message}</p> : !data ? <p role="status">Loading evaluation…</p> : <>
      <p>Processing: {data.job?.state === 'dead_letter' ? 'Needs operator attention' : data.job?.state || 'No evaluation job'}{data.job ? ` · Attempt ${data.job.attempts} of ${data.job.max_attempts}` : ''}</p>
      {data.job?.last_error_code && <p role="status">Processing was interrupted. The original inquiry remains saved.</p>}
      {!data.evaluations.length && <p>No evaluation has completed.</p>}
      {data.evaluations.map((entry) => <div key={entry.id} className="space-y-2 border-t pt-3">
        <h3 className="font-semibold">{decisions[entry.result.decision]}</h3>
        <p>{entry.created_at} · Policy {entry.policy_version ?? 'not configured'}</p>
        <ul className="list-disc pl-5">{entry.result.reason_codes.map((reason) => <li key={reason}>{reasons[reason] || 'Additional VA review is required.'}</li>)}</ul>
        {entry.result.budget && <details><summary className="cursor-pointer underline">Original budget and currency evidence</summary>
          <pre className="overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(entry.result.budget, null, 2)}</pre>
          <p>The AUD projection uses cents rounded down.</p>
        </details>}
      </div>)}
      {data.drafts.map((entry) => <details key={entry.id}><summary className="cursor-pointer underline">Draft version {entry.version} · Requires VA review</summary><p className="whitespace-pre-wrap">{entry.draft.text}</p></details>)}
    </>}
  </section>;
}
