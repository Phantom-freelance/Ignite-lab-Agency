'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CoreError, jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Policy = { version: string | null; max_retries: number | null; minimum_delay_seconds: number | null };
const path = '/notifications/slack-retry-policy';

export function SlackRetryPolicy({ organization }: { organization: string }) {
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState<{ revision: number; policy: Policy } | null>(null);
  const [failed, setFailed] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const pending = useRef<{ key: string; payload: string } | null>(null);
  const policy = loaded?.revision === revision ? loaded.policy : null;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void scopedRequest<Policy>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setLoaded({ revision, policy: value });
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(revision);
    });
    return () => controller.abort();
  }, [open, organization, revision]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!policy || saving) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    const enable = data.get('savedMode') === 'enable';
    const approval = String(data.get('approval')).trim();
    if (!approval) {
      setError('Enter the policy approval reference.');
      return;
    }
    const details = {
      expected_version: policy.version,
      max_retries: enable ? Number(data.get('maxRetries')) : null,
      minimum_delay_seconds: enable ? Number(data.get('minimumDelay')) : null,
      approval_reference: approval,
    };
    const payload = JSON.stringify(details);
    if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await scopedRequest(organization, path, jsonCommand('PUT', { ...details, request_id: pending.current.key }));
      pending.current = null;
      setMessage('Slack retry policy saved.');
      setRevision(value => value + 1);
    } catch (cause) {
      setError(cause instanceof CoreError && cause.status === 409
        ? 'The policy changed. Refresh it before reviewing a new limit.'
        : 'Could not confirm the policy change. Retry the same values or refresh.');
    } finally {
      setSaving(false);
    }
  }

  return <section aria-label="Slack notification retry policy" className="space-y-2 rounded border p-4">
    <h2 className="text-lg font-semibold">Slack notification retry policy</h2>
    <button className={button} onClick={() => {
      setOpen(value => !value);
      setRevision(value => value + 1);
      setError('');
      setMessage('');
    }}>{open ? 'Hide Slack retry policy' : 'Manage Slack retry policy'}</button>
    {open && <>
      <button className={button} disabled={saving} onClick={() => {
        setRevision(value => value + 1);
        setError('');
        setMessage('');
      }}>Refresh retry policy</button>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {failed === revision ? <p role="alert">Could not load the Slack retry policy.</p> :
        policy ? <form aria-label="Approve Slack retry policy" key={revision} className="space-y-2" onSubmit={save}>
          <fieldset disabled={saving} className="space-y-2">
            <p>{policy.max_retries === null ? 'Retries disabled' : 'Retries enabled for explicit Slack rate limits'}</p>
            <label className="block">Maximum retries per alert
              <input className={field} name="maxRetries" required type="number" min={1} max={2147483647} defaultValue={policy.max_retries ?? ''} />
            </label>
            <label className="block">Minimum wait in seconds
              <input className={field} name="minimumDelay" required type="number" min={1} max={2147483647} defaultValue={policy.minimum_delay_seconds ?? ''} />
            </label>
            <label className="block">Policy approval reference<input className={field} name="approval" required maxLength={250} /></label>
            <div className="flex flex-wrap gap-2">
              <button className={button} name="savedMode" value="enable">Save retry policy</button>
              <button className={button} name="savedMode" value="disable" formNoValidate disabled={policy.max_retries === null}>Disable Slack retries</button>
            </div>
          </fieldset>
        </form> : <p role="status">Loading Slack retry policy…</p>}
    </>}
  </section>;
}
