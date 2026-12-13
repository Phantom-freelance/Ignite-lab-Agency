'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useCoreAuth } from '@/context/core-auth';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';
import { UpworkReplies } from './upwork-replies';
import { UpworkContractProject } from './upwork-contract-project';

type Assessment = {
  id: string;
  currency: string;
  bid_minor: string;
  fee_minor: string;
  employee_floor_minor: string;
  profit_minor: string;
  connects: number;
  decision: string;
  reason_codes: string[];
};
type Pricing = {
  record_version: number;
  observation_revision: number | null;
  original_budget: { type: string; currency: string | null; budget_min: string | null } | null;
  can_configure: boolean;
  draft_id: string | null;
  draft_current: boolean;
  employee_id: string | null;
  margin_version: number;
  rate_version: number;
  rules_current: boolean;
  minimum_margin_bps: number | null;
  hourly_minor: string | null;
  latest_assessment: Assessment | null;
  assessment_current: boolean;
};
type Eligibility = {
  reasons: string[];
  price_id?: string;
  review_id?: string;
  review_version?: number;
  policy_version: number;
  submission_transport_available: boolean;
  reservation: { id: string; connects: number; expires_at: string; status: 'held' | 'released' | 'expired' | 'attempted' } | null;
  attempt: {
    id: string;
    reservation_id: string;
    status: 'submitting' | 'submission_unknown' | 'submitted';
    provider_proposal_id: string | null;
    connects: number;
  } | null;
};
type Command = (data: FormData) => Promise<unknown>;

const reasons: Record<string, string> = {
  current_price_required: 'Save a current qualified price.',
  proposal_policy_unavailable: 'The agency reservation policy is missing, paused or expired.',
  organization_automation_paused: 'The organization’s automation policy is paused or incomplete.',
  current_owner_review_required: 'The owner’s eligibility review is missing or expired.',
  posting_not_open_or_already_applied: 'The posting is closed or already has an application.',
  represented_member_not_allowed: 'The represented employee’s agency permission is missing.',
  scope_or_risk_needs_review: 'Scope, requirements or risk needs review.',
  employee_skills_do_not_match: 'The represented employee lacks a required skill.',
  deadline_or_employee_availability_insufficient: 'The deadline or employee availability leaves insufficient time.',
  aud_budget_or_fx_ineligible: 'The source budget or current FX does not meet the AUD floor.',
  employee_capacity_exhausted: 'The employee has insufficient capacity after existing holds.',
  connects_evidence_or_balance_insufficient: 'Required Connects differ from the estimate or the balance is insufficient.',
  daily_proposal_or_connects_cap_reached: 'The daily proposal or Connects cap has been reached.',
  opportunity_already_reserved: 'This opportunity already has an active hold.',
  opportunity_submission_already_attempted: 'An attempt is recorded for this posting.',
  unresolved_upwork_submission: 'An unresolved Upwork attempt is holding the agency’s submission budget.',
  bid_exceeds_source_budget: 'The bid exceeds the source budget.',
  delivery_below_employee_floor: 'The delivery estimate falls below the employee’s rate floor.',
  margin_below_owner_minimum: 'The estimated margin falls below the owner’s floor.',
};

const value = (data: FormData, key: string) => String(data.get(key) ?? '').trim();
const integer = (data: FormData, key: string) => Number(value(data, key));
const timestamp = (data: FormData, key: string) => new Date(value(data, key)).toISOString();
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';

function Input({ name, label, type = 'text', initial, max }: {
  name: string; label: string; type?: string; initial?: string | number | null; max?: number;
}) {
  return <label className="block">{label}
    <input className={field} name={name} type={type} required defaultValue={initial ?? undefined}
      min={type === 'number' ? 0 : undefined} max={max}
      pattern={type === 'text' && name.endsWith('_minor') ? '(0|[1-9][0-9]{0,15})' : undefined}
      maxLength={type === 'url' ? 2000 : undefined}/>
  </label>;
}

function CommandForm({ name, submit, onSubmit, saved, children }: {
  name: string; submit: string; onSubmit: Command; saved: () => void; children: ReactNode;
}) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await onSubmit(new FormData(event.currentTarget));
      saved();
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <form aria-label={name} onSubmit={send} className="mt-3 space-y-2">
    <fieldset disabled={busy} className="space-y-3">{children}<button className={button}>{submit}</button></fieldset>
    {error && <p role="alert">{error}</p>}
  </form>;
}

function ProposalWorkspace({ record, organization }: { record: string; organization: string }) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ revision: number; pricing?: Pricing; eligibility?: Eligibility; error?: string }>();
  const attempts = useRef(new Map<string, { body: string; key: string }>());
  const path = '/upwork/proposals/' + record;
  const reload = () => setRevision(number => number + 1);
  useEffect(() => {
    let active = true;
    Promise.all([
      scopedRequest<Pricing>(organization, path + '/pricing'),
      scopedRequest<Eligibility>(organization, path + '/eligibility'),
    ]).then(([pricing, eligibility]) => {
      if (active) setState({ revision, pricing, eligibility });
    }).catch(error => {
      if (active) setState({ revision, error: errorMessage(error) });
    });
    return () => { active = false; };
  }, [organization, path, revision]);

  async function save(url: string, body: unknown, idempotent = false) {
    const request = jsonCommand('POST', body);
    if (!idempotent) return scopedRequest(organization, url, request);
    const serialized = JSON.stringify(body);
    const previous = attempts.current.get(url);
    const key = previous?.body === serialized ? previous.key : crypto.randomUUID();
    attempts.current.set(url, { body: serialized, key });
    const receipt = await scopedRequest(organization, url, { ...request, headers: { 'Idempotency-Key': key } });
    attempts.current.delete(url);
    return receipt;
  }

  const pricing = state?.revision === revision ? state.pricing : undefined;
  const eligibility = state?.revision === revision ? state.eligibility : undefined;
  const error = state?.revision === revision ? state.error : undefined;
  if (error) return <p role="alert">{error}</p>;
  if (!pricing || !eligibility) return <p role="status">Loading proposal preparation…</p>;
  const assessment = pricing.latest_assessment;
  const currency = pricing.original_budget?.currency;
  const reservation = eligibility.reservation;
  const attempt = eligibility.attempt;
  const canReserve = !eligibility.reasons.length && eligibility.review_id && eligibility.price_id;
  const hasFixedBudget = Boolean(currency && pricing.original_budget?.type === 'fixed_price' && pricing.original_budget.budget_min);

  return <div className="space-y-4">
    <button type="button" className="underline" onClick={reload}>Refresh proposal status</button>
    <section className="space-y-2 rounded border p-3" aria-label="Pricing">
      <h2 className="text-xl font-semibold">Pricing</h2>
      <p>{hasFixedBudget ? `Current listing budget ${currency} ${pricing.original_budget?.budget_min}` : 'A current fixed-price listing budget is required.'}</p>
      {!pricing.draft_current && <p>Save and approve a draft with the represented employee on the request first.</p>}
      {assessment && <div role="status">
        <p>{pricing.assessment_current ? 'Current assessment' : 'Historical assessment'} · {assessment.decision === 'price_qualified' ? 'Price qualified' : 'Needs review'}</p>
        <p>{assessment.currency} minor units · Bid {assessment.bid_minor} · Net margin amount {assessment.profit_minor} · Connects {assessment.connects}</p>
        <ul>{assessment.reason_codes.map(reason => <li key={reason}>{reasons[reason] ?? reason.replaceAll('_', ' ')}</li>)}</ul>
      </div>}
      {pricing.can_configure && <details>
        <summary className="cursor-pointer font-semibold">Owner pricing rules</summary>
        <CommandForm name="Margin rule" submit="Save margin rule" saved={reload} onSubmit={data => save('/upwork/proposals/pricing-rules/margin', {
          expected_version: pricing.margin_version, value: value(data, 'margin'), evidence: value(data, 'evidence'),
        })}>
          <Input name="margin" label="Minimum margin (basis points)" type="number" max={10000} initial={pricing.minimum_margin_bps}/>
          <Input name="evidence" label="Margin evidence URL" type="url"/>
        </CommandForm>
        {pricing.employee_id && hasFixedBudget && <CommandForm name="Employee rate" submit="Save employee rate" saved={reload}
          onSubmit={data => save('/upwork/proposals/pricing-rules/employee-rate', {
            expected_version: pricing.rate_version, employee_id: pricing.employee_id, currency,
            value: value(data, 'hourly_minor'), evidence: value(data, 'evidence'),
          })}>
          <Input name="hourly_minor" label={`Employee hourly floor (${currency} minor units)`} initial={pricing.hourly_minor}/>
          <Input name="evidence" label="Employee rate evidence URL" type="url"/>
        </CommandForm>}
      </details>}
      {pricing.draft_current && hasFixedBudget && !pricing.rules_current && <p>Current owner margin and employee rate rules are required.</p>}
      {pricing.draft_current && pricing.rules_current && hasFixedBudget && <details>
        <summary className="cursor-pointer font-semibold">Assess a bid</summary>
        <CommandForm name="Bid assessment" submit="Save price assessment" saved={reload} onSubmit={data => save(path + '/pricing', {
          observation_revision: pricing.observation_revision, record_version: pricing.record_version,
          draft_id: pricing.draft_id, margin_version: pricing.margin_version, rate_version: pricing.rate_version,
          cost: {
            bid_minor: value(data, 'bid_minor'), delivery_minor: value(data, 'delivery_minor'),
            connects: value(data, 'connects'), connects_unit_minor: value(data, 'connects_unit_minor'),
            fee_bps: value(data, 'fee_bps'), estimated_minutes: value(data, 'estimated_minutes'),
            scope_evidence: value(data, 'scope_evidence'), cost_evidence: value(data, 'cost_evidence'),
          },
        }, true)}>
          <Input name="bid_minor" label={`Bid (${currency} minor units)`}/>
          <Input name="delivery_minor" label={`Delivery cost (${currency} minor units)`}/>
          <Input name="estimated_minutes" label="Estimated work (minutes)" type="number"/>
          <Input name="fee_bps" label="Provider fee (basis points)" type="number" max={10000}/>
          <Input name="connects" label="Estimated Connects" type="number"/>
          <Input name="connects_unit_minor" label={`Cost per Connect (${currency} minor units)`}/>
          <Input name="scope_evidence" label="Scope evidence URL" type="url"/>
          <Input name="cost_evidence" label="Cost evidence URL" type="url"/>
        </CommandForm>
      </details>}
    </section>
    <section className="space-y-2 rounded border p-3" aria-label="Eligibility and reservation">
      <h2 className="text-xl font-semibold">Eligibility and reservation</h2>
      {eligibility.reasons.length > 0 ? <ul className="list-disc pl-5">
        {eligibility.reasons.map(reason => <li key={reason}>{reasons[reason] ?? reason.replaceAll('_', ' ')}</li>)}
      </ul> : <p>The current review meets the local reservation checks.</p>}
      {reservation && <p role="status">Reservation {reservation.status} · {reservation.connects} Connects · Expires {new Date(reservation.expires_at).toLocaleString()}</p>}
      {pricing.can_configure && <details>
        <summary className="cursor-pointer font-semibold">Agency reservation policy</summary>
        <CommandForm name="Agency reservation policy" submit="Save reservation policy" saved={reload}
          onSubmit={data => save('/upwork/proposals/policy', {
            expected_version: eligibility.policy_version, enabled: data.has('enabled'),
            proposal_cap: integer(data, 'proposal_cap'), connects_cap: integer(data, 'connects_cap'),
            evidence: value(data, 'evidence'), expires_at: timestamp(data, 'expires_at'),
          })}>
          <Input name="proposal_cap" label="Daily proposal hold limit" type="number"/>
          <Input name="connects_cap" label="Daily Connects hold limit" type="number"/>
          <Input name="evidence" label="Agency approval evidence URL" type="url"/>
          <Input name="expires_at" label="Policy expiry (local)" type="datetime-local"/>
          <label className="block"><input name="enabled" type="checkbox"/> Enable local reservations</label>
        </CommandForm>
      </details>}
      {pricing.can_configure && pricing.assessment_current && assessment?.decision === 'price_qualified' && <details>
        <summary className="cursor-pointer font-semibold">Owner eligibility review</summary>
        <CommandForm name="Owner eligibility review" submit="Save eligibility review" saved={reload}
          onSubmit={data => save(path + '/eligibility', {
            price_id: assessment.id, expected_version: eligibility.review_version ?? 0, expires_at: timestamp(data, 'expires_at'),
            facts: {
              posting_open: data.has('posting_open'), member_allowed: data.has('member_allowed'),
              unapplied: data.has('unapplied'), scope_cleared: data.has('scope_cleared'),
              member_id: value(data, 'member_id'), skills: value(data, 'skills').split(',').map(skill => skill.trim()).filter(Boolean),
              deadline: timestamp(data, 'deadline'), required_connects: integer(data, 'required_connects'),
              available_connects: integer(data, 'available_connects'), posting_evidence: value(data, 'posting_evidence'),
              member_evidence: value(data, 'member_evidence'), connects_evidence: value(data, 'connects_evidence'),
              scope_evidence: value(data, 'scope_evidence'),
            },
          })}>
          <Input name="member_id" label="Represented Upwork member ID"/>
          <Input name="skills" label="Required skills (comma separated)"/>
          <Input name="deadline" label="Required completion by (local)" type="datetime-local"/>
          <Input name="required_connects" label="Required Connects" type="number" initial={assessment.connects}/>
          <Input name="available_connects" label="Available agency Connects" type="number"/>
          <Input name="posting_evidence" label="Posting evidence URL" type="url"/>
          <Input name="member_evidence" label="Agency member evidence URL" type="url"/>
          <Input name="connects_evidence" label="Connects evidence URL" type="url"/>
          <Input name="scope_evidence" label="Scope and risk evidence URL" type="url"/>
          <Input name="expires_at" label="Review expiry (local)" type="datetime-local"/>
          <label className="block"><input name="posting_open" type="checkbox"/> Posting is open</label>
          <label className="block"><input name="unapplied" type="checkbox"/> Agency has no existing proposal</label>
          <label className="block"><input name="member_allowed" type="checkbox"/> Agency member may apply</label>
          <label className="block"><input name="scope_cleared" type="checkbox"/> Scope, requirements and risk reviewed</label>
        </CommandForm>
      </details>}
      {canReserve && <CommandForm name="Reserve proposal" submit="Hold Connects and capacity" saved={reload}
        onSubmit={() => save(path + '/reservations', {
          price_id: eligibility.price_id, review_id: eligibility.review_id, policy_version: eligibility.policy_version,
        }, true)}>{null}</CommandForm>}
      {pricing.can_configure && reservation?.status === 'held' &&
        <CommandForm name="Release proposal reservation" submit="Release reservation" saved={reload}
          onSubmit={() => save(path + '/reservations/' + reservation.id + '/release', {})}>{null}</CommandForm>}
      {attempt?.status === 'submitting' && <p role="status">Submission underway. Refresh to check the result.</p>}
      {attempt?.status === 'submission_unknown' && <p role="status">Submission unconfirmed. The {attempt.connects} Connects hold is protected while the provider result is checked.</p>}
      {attempt?.status === 'submitted' && <>
        <p role="status">Submitted to Upwork · Proposal {attempt.provider_proposal_id}</p>
        <UpworkReplies key={`${organization}/${record}`} organization={organization} record={record} />
        <UpworkContractProject key={`contract/${organization}/${record}`} organization={organization} record={record} />
      </>}
      {eligibility.submission_transport_available && !attempt && reservation?.status === 'held' &&
        !eligibility.reasons.includes('unresolved_upwork_submission') &&
        <CommandForm name="Submit Upwork proposal" submit="Submit reviewed proposal" saved={reload}
          onSubmit={() => save(path + '/reservations/' + reservation.id + '/submit', {})}>
          <p>This action requests one Upwork submission using the reviewed draft and {reservation.connects} Connects.</p>
        </CommandForm>}
      {eligibility.submission_transport_available && attempt?.status === 'submission_unknown' &&
        <CommandForm name="Check Upwork submission" submit="Check provider receipt" saved={reload}
          onSubmit={() => save(path + '/reservations/' + attempt.reservation_id + '/reconcile', {})}>
          {null}
        </CommandForm>}
      {pricing.can_configure && !eligibility.submission_transport_available && <p>Upwork submission transport is unavailable.</p>}
    </section>
  </div>;
}

export function UpworkProposal({ record }: { record: string }) {
  const { user } = useCoreAuth();
  if (!user?.organization_id || !user.roles.some(role => role === 'owner' || role === 'va')) {
    return <p role="alert">Upwork proposals require owner or assigned VA access.</p>;
  }
  const key = JSON.stringify([record, user.organization_id, user.id, user.roles, user.aal]);
  return <section aria-label="Upwork proposal preparation" className="space-y-4">
    <h1 className="text-3xl font-bold">Upwork proposal preparation</h1>
    <div className="flex flex-wrap gap-4">
      <Link href="/dashboard/upwork" className="underline">Back to Upwork discovery</Link>
      <Link href={`/dashboard/orders/${record}`} className="underline">Open request and draft</Link>
    </div>
    <ProposalWorkspace key={key} record={record} organization={user.organization_id}/>
  </section>;
}
