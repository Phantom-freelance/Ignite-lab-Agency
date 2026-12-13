'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Project = { id: string; contract_reference: string; currency: string; amount_minor: string; accepted_at: string;
  task: { id: string; title: string; status: 'blocked_funding' } };
type ContractWorkspace = { project: Project | null; verification_available: boolean };

export function UpworkContractProject({ organization, record }: { organization: string; record: string }) {
  const path = `/upwork/proposals/${record}/contract-project`;
  const [workspace, setWorkspace] = useState<ContractWorkspace | null>(null);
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
      <p role="status">Project created · Funding required</p>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div><dt>Contract reference</dt><dd className="break-all">{project.contract_reference}</dd></div>
        <div><dt>Accepted on</dt><dd><time dateTime={project.accepted_at}>{new Date(project.accepted_at).toLocaleString()}</time></dd></div>
        <div><dt>Contract amount</dt><dd>{project.currency} {project.amount_minor} minor units</dd></div>
        <div><dt>Payment route</dt><dd>Upwork</dd></div>
      </dl>
      <p>{project.task.title} · Blocked pending funding verification</p>
    </> : workspace?.verification_available ? <form aria-label="Verify Upwork contract" className="space-y-2" onSubmit={convert}>
      <label className="block">Upwork contract reference<input name="contract_reference" className={field} maxLength={120} required /></label>
      <button className={button} disabled={busy}>Verify contract and create project</button>
    </form> : workspace ? <p role="status">Awaiting approved Upwork contract verification.</p> : !error && <p role="status">Loading project status…</p>}
  </section>;
}
