'use client';

import { useEffect, useState } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button } from './auth';
import { UpworkManualReply } from './upwork-manual-reply';

type Reply = { sequence: number; sent_at: string; body: string | null; content_expires_at: string | null; acknowledged_at: string | null };
type Inbox = { control: 'human_control'; assigned_va: string | null; messages: Reply[] };
type Acknowledgment = { sequence: number; acknowledged_at: string };

export function UpworkReplies({ organization, record }: { organization: string; record: string }) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [before, setBefore] = useState<number | undefined>();
  const [refresh, setRefresh] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [acknowledging, setAcknowledging] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const path = `/upwork/proposals/${record}/replies`;

  useEffect(() => {
    const controller = new AbortController();
    const query = before === undefined ? '' : '?before=' + before;
    void scopedRequest<Inbox>(organization, path + query, { signal: controller.signal })
      .then(result => {
        if (!controller.signal.aborted) {
          setInbox(result);
          setUnavailable(false);
          setNow(Date.now());
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setInbox(null);
          setUnavailable(true);
        }
      });
    return () => controller.abort();
  }, [organization, path, before, refresh]);

  useEffect(() => {
    const expiry = Math.min(...(inbox?.messages ?? [])
      .map(reply => reply.content_expires_at ? Date.parse(reply.content_expires_at) : 0)
      .filter(value => value > now));
    if (!Number.isFinite(expiry)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(2_147_483_647, Math.max(1, expiry - Date.now())));
    return () => clearTimeout(timer);
  }, [inbox, now]);

  async function acknowledge(sequence: number) {
    setAcknowledging(sequence);
    setActionError('');
    try {
      const receipt = await scopedRequest<Acknowledgment>(organization, `${path}/${sequence}/acknowledge`, jsonCommand('POST', {}));
      setInbox(current => current && { ...current, messages: current.messages.map(reply => reply.sequence === receipt.sequence
        ? { ...reply, acknowledged_at: receipt.acknowledged_at } : reply) });
      setRefresh(value => value + 1);
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : 'Unable to acknowledge this reply.');
    } finally {
      setAcknowledging(null);
    }
  }

  return <section className="space-y-4 rounded-lg border p-4" aria-labelledby="upwork-client-replies">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="upwork-client-replies" className="text-lg font-semibold">Upwork client replies</h2>
      <button className={button} disabled={acknowledging !== null} onClick={() => { setInbox(null); setUnavailable(false); setActionError(''); setBefore(undefined); setRefresh(value => value + 1); }}>
        Refresh replies
      </button>
    </div>
    {actionError && <p role="alert">{actionError}</p>}
    {unavailable ? <p role="status">No reply timeline is available.</p> : !inbox ? <p role="status">Loading replies…</p> : <>
      <p role="status">Human control{inbox.assigned_va ? '' : ' · VA assignment needed'}</p>
      {inbox.messages.length === 0 ? <p>No earlier replies.</p> : <ol className="space-y-3">
        {inbox.messages.map(reply => <li key={reply.sequence} className="rounded-md border p-3">
          <time dateTime={reply.sent_at} className="text-sm text-muted-foreground">{new Date(reply.sent_at).toLocaleString()}</time>
          <p className="mt-2 whitespace-pre-wrap break-words">
            {reply.content_expires_at && Date.parse(reply.content_expires_at) > now ? reply.body : 'Reply text expired.'}
          </p>
          {reply.acknowledged_at ? <p className="mt-2 text-sm text-muted-foreground">Acknowledged</p> :
            <button className={button + ' mt-2'} disabled={acknowledging !== null} onClick={() => void acknowledge(reply.sequence)}>
              {acknowledging === reply.sequence ? 'Acknowledging…' : 'Acknowledge reply'}
            </button>}
        </li>)}
      </ol>}
      {inbox.messages.length === 20 && <button className={button} disabled={acknowledging !== null} onClick={() => {
        setBefore(inbox.messages[inbox.messages.length - 1].sequence);
        setInbox(null);
      }}>Earlier replies</button>}
      <UpworkManualReply key={refresh} organization={organization} record={record} />
    </>}
  </section>;
}
