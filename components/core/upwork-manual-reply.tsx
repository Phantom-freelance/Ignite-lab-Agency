'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Draft = {
  id: string;
  sequence: number;
  body: string | null;
  current: boolean;
  reviewed_at: string | null;
  prepared_at: string | null;
  resolution: 'reported' | 'unsent' | null;
};
type Workspace = { sequence: number; can_manage: boolean; can_draft: boolean; context_expires_at: string | null;
  proposal_reference: string; draft: Draft | null };

export function UpworkManualReply({ organization, record }: { organization: string; record: string }) {
  const path = `/upwork/proposals/${record}/reply-draft`;
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const draftIntent = useRef<{ input: string; key: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Workspace>(organization, path, { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) { setWorkspace(value); setNow(Date.now()); } })
      .catch(problem => { if (!controller.signal.aborted) { setWorkspace(null); setError(problem.message); } });
    return () => controller.abort();
  }, [organization, path, refresh]);

  const expires = workspace?.context_expires_at ? Date.parse(workspace.context_expires_at) : 0;
  useEffect(() => {
    if (!(expires > now)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(2_147_483_647, Math.max(1, expires - Date.now())));
    return () => clearTimeout(timer);
  }, [expires, now]);

  const draft = workspace?.draft;
  const pending = Boolean(draft?.prepared_at && !draft.resolution);

  async function command(input: Record<string, unknown>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await scopedRequest<Draft>(organization, path, jsonCommand('POST', input));
      if (input.action === 'prepare' && result.body) {
        try {
          await navigator.clipboard.writeText(result.body);
          setNotice('Reviewed reply copied. Send it from the matching room in Upwork.');
        } catch {
          setNotice('Select and copy the reviewed text below, then send it from the matching room in Upwork.');
        }
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not update this reply draft.');
    } finally {
      setRefresh(value => value + 1);
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;
    const body = String(new FormData(event.currentTarget).get('body') ?? '');
    const input = { action: 'save', draft_id: draft?.id ?? null, sequence: workspace.sequence, body };
    const fingerprint = JSON.stringify(input);
    if (draftIntent.current?.input !== fingerprint) draftIntent.current = { input: fingerprint, key: crypto.randomUUID() };
    void command({ ...input, request_id: draftIntent.current.key });
  }

  function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const values = new FormData(event.currentTarget);
    void command({ action: 'report', draft_id: draft.id, room: values.get('room'), reference: values.get('reference') });
  }

  return <section className="space-y-4 rounded-lg border p-4" aria-label="Manual Upwork reply">
    <h2 className="text-lg font-semibold">Manual Upwork reply</h2>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {workspace ? <>
      <p>Upwork proposal {workspace.proposal_reference}</p>
      {pending && <p role="status">A reply was prepared for manual sending. Check the Upwork room before preparing another reply.</p>}
      {draft?.resolution === 'reported' && <p role="status">Send reported by VA · awaiting Upwork confirmation</p>}
      {draft?.resolution === 'unsent' && <p role="status">VA recorded that the prepared reply was unsent.</p>}
      {draft && !draft.current && !draft.resolution && <p>Draft context changed. Review the latest client reply before preparing new text.</p>}
      {workspace.can_manage && <>
        {workspace.can_draft && expires > now && !pending && <form key={draft?.id ?? 'new'} aria-label="Save manual reply draft" className="space-y-2" onSubmit={save}>
          <label className="block">Reply draft<textarea name="body" className={field} defaultValue={draft?.current && !draft.resolution ? draft.body ?? '' : ''} maxLength={20000} required /></label>
          <button className={button} disabled={busy}>Save reply draft</button>
        </form>}
        {expires > now && draft?.current && draft.body && !draft.resolution && <div className="space-y-2">
          <p className="font-medium">Saved reply for client reply {draft.sequence}</p>
          <blockquote className="whitespace-pre-wrap break-words rounded border p-3">{draft.body}</blockquote>
          {draft.reviewed_at ? <button type="button" className={button} disabled={busy} onClick={() => void command({ action: 'prepare', draft_id: draft.id })}>
            {pending ? 'Copy reviewed reply again' : 'Prepare and copy reviewed reply'}
          </button> : <button type="button" className={button} disabled={busy} onClick={() => void command({ action: 'review', draft_id: draft.id })}>Approve saved reply</button>}
        </div>}
        {pending && draft && <div className="space-y-3">
          <a className="underline" href="https://www.upwork.com/messages/" target="_blank" rel="noreferrer">Open Upwork Messages</a>
          <form aria-label="Report manual Upwork send" className="space-y-2" onSubmit={report}>
            <label className="block">Upwork room code<input name="room" className={field} pattern="[A-Za-z0-9_\-]+" maxLength={200} required /></label>
            <label className="block">Sent message reference<input name="reference" className={field} pattern="[A-Za-z0-9_\-]+" maxLength={200} required /></label>
            <button className={button} disabled={busy}>Record reported send</button>
          </form>
          <button type="button" className={button} disabled={busy} onClick={() => void command({ action: 'unsent', draft_id: draft.id, checked: true })}>I checked Upwork and this reply was unsent</button>
        </div>}
        {(!workspace.can_draft || expires <= now) && !pending && <p>Current reply text has expired. Review the conversation in Upwork.</p>}
      </>}
    </> : !error && <p role="status">Loading draft status…</p>}
  </section>;
}
