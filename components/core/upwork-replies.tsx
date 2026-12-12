'use client';

import { useEffect, useState } from 'react';
import { scopedRequest } from '@/lib/core-http';
import { button } from './auth';

type Reply = { sequence: number; sent_at: string; body: string | null; content_expires_at: string | null };
type Inbox = { control: 'human_control'; assigned_va: string | null; messages: Reply[] };

export function UpworkReplies({ organization, record }: { organization: string; record: string }) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [before, setBefore] = useState<number | undefined>();
  const [refresh, setRefresh] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const controller = new AbortController();
    const query = before === undefined ? '' : '?before=' + before;
    void scopedRequest<Inbox>(organization, `/upwork/proposals/${record}/replies${query}`, { signal: controller.signal })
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
  }, [organization, record, before, refresh]);

  useEffect(() => {
    const expiry = Math.min(...(inbox?.messages ?? [])
      .map(reply => reply.content_expires_at ? Date.parse(reply.content_expires_at) : 0)
      .filter(value => value > now));
    if (!Number.isFinite(expiry)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(2_147_483_647, Math.max(1, expiry - Date.now())));
    return () => clearTimeout(timer);
  }, [inbox, now]);

  return <section className="space-y-4 rounded-lg border p-4" aria-labelledby="upwork-client-replies">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="upwork-client-replies" className="text-lg font-semibold">Upwork client replies</h2>
      <button className={button} onClick={() => { setInbox(null); setUnavailable(false); setBefore(undefined); setRefresh(value => value + 1); }}>
        Refresh replies
      </button>
    </div>
    {unavailable ? <p role="status">No reply timeline is available.</p> : !inbox ? <p role="status">Loading replies…</p> : <>
      <p role="status">Human control{inbox.assigned_va ? '' : ' · VA assignment needed'}</p>
      {inbox.messages.length === 0 ? <p>No earlier replies.</p> : <ol className="space-y-3">
        {inbox.messages.map(reply => <li key={reply.sequence} className="rounded-md border p-3">
          <time dateTime={reply.sent_at} className="text-sm text-muted-foreground">{new Date(reply.sent_at).toLocaleString()}</time>
          <p className="mt-2 whitespace-pre-wrap break-words">
            {reply.content_expires_at && Date.parse(reply.content_expires_at) > now ? reply.body : 'Reply text expired.'}
          </p>
        </li>)}
      </ol>}
      {inbox.messages.length === 20 && <button className={button} onClick={() => {
        setBefore(inbox.messages[inbox.messages.length - 1].sequence);
        setInbox(null);
      }}>Earlier replies</button>}
    </>}
  </section>;
}
