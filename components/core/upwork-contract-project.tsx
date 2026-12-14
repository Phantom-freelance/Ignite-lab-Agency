'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';
import { AssignmentWorkspace } from './assignments';
import { DeliveryWorkspace } from './delivery';

type Project = { id: string; contract_reference: string; currency: string; amount_minor: string; accepted_at: string;
  task: { id: string; title: string; status: 'blocked_funding' | 'authorized' } };
type ContractWorkspace = { project: Project | null; verification_available: boolean };
type FundingWorkspace = { verification_available: boolean; funding: null | {
  milestone_reference: string; currency: string; required_minor: string; funded_minor: string; observed_at: string;
  decision: 'inactive' | 'fully_funded' | 'insufficient';
} };

function MilestoneFunding({ organization, path, onVerified }: { organization: string; path: string; onVerified: () => void }) {
  const [workspace, setWorkspace] = useState<FundingWorkspace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<FundingWorkspace>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setWorkspace(value);
    }).catch(problem => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'Could not load milestone funding.');
    });
    return () => controller.abort();
  }, [organization, path]);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reference = new FormData(event.currentTarget).get('milestone_reference');
    setError('');
    setBusy(true);
    try {
      setWorkspace(await scopedRequest<FundingWorkspace>(organization, path,
        jsonCommand('POST', { milestone_reference: reference })));
      onVerified();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not verify milestone funding.');
    } finally {
      setBusy(false);
    }
  }

  const funding = workspace?.funding;
  const decisions = { inactive: 'Inactive milestone', fully_funded: 'Milestone fully funded', insufficient: 'Insufficient milestone funding' };
  return <section className="space-y-2" aria-label="Upwork milestone funding">
    <h3 className="font-semibold">Milestone funding</h3>
    {error && <p role="alert">{error}</p>}
    {funding && <>
      <p role="status">{decisions[funding.decision]} at last verification</p>
      <p>{funding.currency} {funding.funded_minor} of {funding.required_minor} minor units · <time dateTime={funding.observed_at}>{new Date(funding.observed_at).toLocaleString()}</time></p>
    </>}
    {workspace?.verification_available ? <form aria-label="Verify Upwork milestone funding" onSubmit={verify} className="space-y-2">
      <label className="block">Upwork milestone reference<input key={funding?.milestone_reference} name="milestone_reference"
        className={field} maxLength={120} required defaultValue={funding?.milestone_reference} readOnly={Boolean(funding)} /></label>
      <button className={button} disabled={busy}>Verify milestone funding</button>
    </form> : workspace ? <p>Awaiting approved Upwork milestone verification.</p> : !error && <p>Loading milestone funding…</p>}
  </section>;
}

export function UpworkContractProject({ organization, record }: { organization: string; record: string }) {
  const path = `/upwork/proposals/${record}/contract-project`;
  const [workspace, setWorkspace] = useState<ContractWorkspace | null>(null);
  const [deliveryRevision, setDeliveryRevision] = useState(0);
  const refreshDelivery = () => setDeliveryRevision(value => value + 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<ContractWorkspace>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setWorkspace(value);
    }).catch(problem => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'Could not load the delivery project.');
    });
    return () => controller.abort();
  }, [organization, path]);

  async function convert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reference = new FormData(event.currentTarget).get('contract_reference');
    setError('');
    setBusy(true);
    try {
      const project = await scopedRequest<Project>(organization, path, jsonCommand('POST', { contract_reference: reference }));
      setWorkspace(current => current && { ...current, project });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not verify this contract.');
    } finally {
      setBusy(false);
    }
  }

  const project = workspace?.project;
  return <section className="space-y-3 rounded-lg border p-4" aria-label="Upwork delivery project">
    <h2 className="text-lg font-semibold">Upwork delivery project</h2>
    {error && <p role="alert">{error}</p>}
    {project ? <>
      <p role="status">Project created</p>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div><dt>Contract reference</dt><dd className="break-all">{project.contract_reference}</dd></div>
        <div><dt>Accepted on</dt><dd><time dateTime={project.accepted_at}>{new Date(project.accepted_at).toLocaleString()}</time></dd></div>
        <div><dt>Contract amount</dt><dd>{project.currency} {project.amount_minor} minor units</dd></div>
        <div><dt>Payment route</dt><dd>Upwork</dd></div>
      </dl>
      <p>{project.task.title}</p>
      <MilestoneFunding organization={organization} path={`${path}/funding`} onVerified={refreshDelivery} />
      <AssignmentWorkspace projectId={project.id} upworkRecord={record} onChange={refreshDelivery} />
      <DeliveryWorkspace key={deliveryRevision} projectId={project.id} upworkRecord={record} />
    </> : workspace?.verification_available ? <form aria-label="Verify Upwork contract" className="space-y-2" onSubmit={convert}>
      <label className="block">Upwork contract reference<input name="contract_reference" className={field} maxLength={120} required /></label>
      <button className={button} disabled={busy}>Verify contract and create project</button>
    </form> : workspace ? <p role="status">Awaiting approved Upwork contract verification.</p> : !error && <p role="status">Loading project status…</p>}
  </section>;
}
