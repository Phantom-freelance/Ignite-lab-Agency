'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CoreError, jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';
import { NotificationFallbackTiming } from './notification-fallback-timing';

type Destination = {
  profile_id: string;
  display_name: string;
  staff_email: string | null;
  eligible: boolean;
  route_version: string | null;
  enabled: boolean;
  slack_recipient: string | null;
  fallback_email: string | null;
  fallback_after_seconds: number | null;
};

const path = '/notifications/destinations';

function DestinationForm({ organization, destination, reload }: {
  organization: string;
  destination: Destination;
  reload: () => void;
}) {
  const [enabled, setEnabled] = useState(destination.enabled && destination.eligible);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const pending = useRef<{ details: string; requestId: string } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const details = {
      enabled,
      expected_version: destination.route_version,
      slack_recipient: enabled ? String(form.get('slack')).trim() : null,
      fallback_email: enabled ? String(form.get('email')).trim() || null : null,
      approval_reference: String(form.get('approval')).trim(),
    };
    const encoded = JSON.stringify(details);
    if (pending.current?.details !== encoded) pending.current = { details: encoded, requestId: crypto.randomUUID() };
    setSaving(true);
    setProblem('');
    try {
      await scopedRequest(organization, `${path}/${destination.profile_id}`,
        jsonCommand('PUT', { ...details, request_id: pending.current.requestId }));
      reload();
    } catch (error) {
      setProblem(error instanceof CoreError && error.status === 409
        ? 'This destination changed. Refresh destinations and review the current settings.'
        : 'Could not confirm the save. Retry the same details or refresh destinations.');
    } finally {
      setSaving(false);
    }
  }

  return <form aria-label={`Notification destination for ${destination.display_name}`} className="space-y-2 rounded border p-3" onSubmit={save}>
    <h3 className="font-semibold">{destination.display_name}</h3>
    {destination.staff_email && <p className="break-all">{destination.staff_email}</p>}
    <p>{destination.enabled ? 'Enabled' : 'Disabled'}{!destination.eligible && ' · Staff access inactive'}</p>
    <fieldset disabled={saving} className="space-y-2">
      <label className="block">
        <input type="checkbox" checked={enabled} disabled={!destination.eligible} onChange={event => setEnabled(event.target.checked)} /> Enable staff alerts
      </label>
      {enabled && <>
        <label className="block">Approved Slack user ID<input name="slack" className={field} required pattern="[UW][A-Z0-9]{5,31}" defaultValue={destination.slack_recipient ?? ''} /></label>
        <label className="block">Approved fallback email<input name="email" className={field} type="email" maxLength={254} defaultValue={destination.fallback_email ?? ''} /></label>
      </>}
      <label className="block">Approval reference<input name="approval" className={field} required maxLength={250} /></label>
      <button className={button} disabled={!enabled && !destination.enabled}>Save destination</button>
    </fieldset>
    {problem && <p role="alert">{problem}</p>}
  </form>;
}

export function NotificationDestinations({ organization }: { organization: string }) {
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState<{ revision: number; items: Destination[] } | null>(null);
  const [failed, setFailed] = useState<number>();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void scopedRequest<{ items: Destination[] }>(organization, path, { signal: controller.signal }).then(({ items }) => {
      if (!controller.signal.aborted) setLoaded({ revision, items });
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(revision);
    });
    return () => controller.abort();
  }, [open, organization, revision]);

  const reload = () => setRevision(value => value + 1);
  const items = loaded?.revision === revision ? loaded.items : null;
  return <section aria-label="Staff notification destinations" className="space-y-3 rounded border p-4">
    <h2 className="text-lg font-semibold">Staff notification destinations</h2>
    <button className={button} onClick={() => {
      if (!open) reload();
      setSaved(false);
      setOpen(value => !value);
    }}>{open ? 'Hide notification destinations' : 'Manage notification destinations'}</button>
    {open && <>
      <p>Use Slack user IDs and fallback emails approved for private staff alerts. Changing a route cancels unclaimed sends on its previous version.</p>
      <button className={button} onClick={() => { setSaved(false); reload(); }}>Refresh destinations</button>
      {saved && <p role="status">Notification destination saved.</p>}
      {failed === revision ? <p role="alert">Could not load notification destinations.</p> :
        items === null ? <p role="status">Loading notification destinations…</p> :
        items.length === 0 ? <p>No eligible staff destinations.</p> : items.map(destination =>
          <div className="space-y-2" key={`${revision}:${destination.profile_id}`}>
            <DestinationForm organization={organization} destination={destination} reload={() => { setSaved(true); reload(); }} />
            {destination.eligible && destination.enabled && destination.fallback_email && destination.route_version &&
              <NotificationFallbackTiming organization={organization} recipient={destination.profile_id} version={destination.route_version}
                initialWait={destination.fallback_after_seconds} reload={() => { setSaved(true); reload(); }} />}
          </div>)}
    </>}
  </section>;
}
