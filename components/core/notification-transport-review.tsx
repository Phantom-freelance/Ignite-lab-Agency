'use client';

import { useEffect, useState } from 'react';
import { jsonCommand, scopedRequest, type Page } from '@/lib/core-http';
import { button } from './auth';

type Attempt = {
  attempt_id: string;
  notification_id: string;
  channel: 'slack' | 'email';
  state: 'awaiting_receipt' | 'uncertain';
  started_at: string;
  reported_at: string | null;
};
type ReviewPage = Page<Attempt> & { verification_available: boolean };

export function NotificationTransportReview({ organization }: { organization: string }) {
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data: ReviewPage } | null>(null);
  const [failedKey, setFailedKey] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const key = `${organization}:${page}:${refresh}`;

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<ReviewPage>(organization, `/notifications/transport-review?page=${page}&limit=20`, {
      signal: controller.signal,
    }).then(data => {
      if (!controller.signal.aborted) setLoaded({ key, data });
    }).catch(() => { if (!controller.signal.aborted) setFailedKey(key); });
    return () => controller.abort();
  }, [organization, page, key]);

  async function verify(attempt: Attempt) {
    setVerificationError('');
    setVerifying(true);
    try {
      await scopedRequest(organization, `/notifications/transport-review/${attempt.attempt_id}/verify`, jsonCommand('POST', {}));
      setRefresh(value => value + 1);
    } catch {
      setVerificationError('No matching provider receipt could be verified. The attempt is still awaiting evidence.');
    } finally {
      setVerifying(false);
    }
  }

  const data = loaded?.key === key ? loaded.data : null;
  return <section aria-label="Staff notification delivery review" className="space-y-3 rounded border p-4">
    <h2 className="text-lg font-semibold">Staff notification delivery review</h2>
    <button className={button} onClick={() => setRefresh(value => value + 1)}>Refresh delivery review</button>
    {verificationError && <p role="alert">{verificationError}</p>}
    {failedKey === key ? <p role="alert">Could not load staff notification delivery attempts.</p> : !data ?
      <p role="status">Loading delivery attempts…</p> : <>
        <p role="status">{data.total ? `${data.total} delivery attempts awaiting evidence` : 'No delivery attempts awaiting evidence'}</p>
        {data.items.map(attempt => <article key={attempt.attempt_id} className="space-y-1 rounded border p-3">
          <h3 className="font-semibold">{attempt.channel === 'slack' ? 'Slack' : 'Email'} · {attempt.state === 'uncertain' ? 'Delivery uncertain' : 'Awaiting receipt'}</h3>
          <p>Started <time dateTime={attempt.started_at}>{new Date(attempt.started_at).toLocaleString()}</time></p>
          <p className="break-all text-sm">Attempt {attempt.attempt_id}</p>
          {data.verification_available && <button className={button} disabled={verifying} onClick={() => void verify(attempt)}>Verify provider receipt</button>}
        </article>)}
        {data.total > 20 && <div className="flex flex-wrap items-center gap-3">
          <button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous delivery attempts</button>
          <span>Page {page}</span>
          <button className={button} disabled={page * 20 >= data.total} onClick={() => setPage(page + 1)}>Next delivery attempts</button>
        </div>}
      </>}
  </section>;
}
