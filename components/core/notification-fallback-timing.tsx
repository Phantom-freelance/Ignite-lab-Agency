'use client';

import { useRef, useState, type FormEvent } from 'react';
import { CoreError, jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

export function NotificationFallbackTiming({ organization, recipient, version, initialWait, reload }: {
  organization: string;
  recipient: string;
  version: string;
  initialWait: number | null;
  reload: () => void;
}) {
  const [enabled, setEnabled] = useState(initialWait !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<{ payload: string; key: string } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const details = {
      expected_version: version,
      fallback_after_seconds: enabled ? Number(form.get('wait')) : null,
      approval_reference: String(form.get('approval')).trim(),
    };
    const payload = JSON.stringify(details);
    if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
    setError('');
    setSaving(true);
    try {
      await scopedRequest(organization, `/notifications/destinations/${recipient}/fallback-timing`,
        jsonCommand('PUT', { ...details, request_id: pending.current.key }));
      reload();
    } catch (cause) {
      setError(cause instanceof CoreError && cause.status === 409
        ? 'The destination changed. Refresh destinations and review the current settings.'
        : 'Could not confirm the timing change. Retry the same details or refresh destinations.');
    } finally {
      setSaving(false);
    }
  }

  return <form aria-label="Notification fallback timing" className="space-y-2 border-t pt-3" onSubmit={save}>
    <fieldset className="space-y-2" disabled={saving}>
      <legend className="font-semibold">Email fallback after an unread Slack alert</legend>
      <label className="block">
        <input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} /> Enable timed fallback
      </label>
      {enabled && <label className="block">Wait after Slack accepts the alert, in seconds
        <input name="wait" className={field} type="number" required min={1} max={2147483647} defaultValue={initialWait ?? ''} />
      </label>}
      <label className="block">Timing approval reference<input className={field} name="approval" required maxLength={250} /></label>
      <button className={button} disabled={!enabled && initialWait === null}>Save fallback timing</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>;
}
