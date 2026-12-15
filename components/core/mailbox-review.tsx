'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { scopedRequest, type Page } from '@/lib/core-http';
import { button } from './auth';
import { MailboxRetention } from './mailbox-retention';
import { MailboxDisposition } from './mailbox-disposition';

type Notice = {
  account_id: string;
  message_reference: string;
  thread_reference: string;
  state: 'metadata_pending' | 'staff_review' | 'label_removed' | 'message_unavailable';
  headers: { name: string; value: string }[];
  captured_at: string;
  marketplace_match?: { platform: 'upwork'; record_id: string; reply_sequence: number } | null;
};

const labels = {
  metadata_pending: 'Awaiting mailbox metadata',
  staff_review: 'Needs staff review',
  label_removed: 'Approved mailbox label removed',
  message_unavailable: 'Message unavailable',
};

export function MailboxReview({ organization }: { organization: string }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data: Page<Notice> } | null>(null);
  const [failed, setFailed] = useState('');
  const key = `${organization}:${page}:${revision}`;
  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Page<Notice>>(organization, `/notifications/mailbox-review?page=${page}&limit=20`, {
      signal: controller.signal,
    }).then(data => {
      if (!controller.signal.aborted) setLoaded({ key, data });
    }).catch(() => { if (!controller.signal.aborted) setFailed(key); });
    return () => controller.abort();
  }, [key, organization, page]);
  const data = loaded?.key === key ? loaded.data : null;
  if (failed === key) return <p role="alert">Could not load mailbox notices.</p>;
  return <section aria-label="Marketplace mailbox review" className="space-y-3 rounded border p-4">
    <h2 className="text-lg font-semibold">Marketplace mailbox review</h2>
    <p>Review notices without a verified marketplace match. Mailbox headers are shown for context.</p>
    <button className={button} onClick={() => setRevision(value => value + 1)}>Refresh mailbox notices</button>
    {!data ? <p role="status">Loading mailbox notices…</p> : <>
      <p role="status">{data.total ? `${data.total} captured mailbox notices` : 'No mailbox notices captured'}</p>
      {[...new Set(data.items.map(item => item.account_id))].map(account =>
        <MailboxRetention key={account} organization={organization} account={account} />)}
      {data.items.map(notice => <article className="space-y-1 rounded border p-3" key={`${notice.account_id}:${notice.message_reference}`}>
        <h3 className="font-semibold">{notice.marketplace_match ? 'Verified Upwork reply match' : labels[notice.state]}</h3>
        {notice.marketplace_match && <p className="text-sm">
          <Link className="underline" href={`/dashboard/upwork/${notice.marketplace_match.record_id}`}>Open matched Upwork conversation</Link>
          {' · Reply '}{notice.marketplace_match.reply_sequence}
        </p>}
        <p>Captured <time dateTime={notice.captured_at}>{new Date(notice.captured_at).toLocaleString()}</time></p>
        <p className="break-all text-sm">Message {notice.message_reference} · Thread {notice.thread_reference}</p>
        {notice.headers.map((header, index) => <p className="break-all" key={`${header.name}:${index}`}>{header.name} {header.value}</p>)}
        <MailboxDisposition organization={organization} account={notice.account_id} message={notice.message_reference} />
      </article>)}
      {data.total > 20 && <div className="flex flex-wrap items-center gap-3">
        <button className={button} disabled={page===1} onClick={() => setPage(page-1)}>Previous mailbox notices</button>
        <span>Page {page}</span>
        <button className={button} disabled={page*20>=data.total} onClick={() => setPage(page+1)}>Next mailbox notices</button>
      </div>}
    </>}
  </section>;
}
