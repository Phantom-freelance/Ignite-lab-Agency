'use client';

import { useEffect, useState } from 'react';
import { jsonCommand, scopedRequest, type Page } from '@/lib/core-http';
import { button } from './auth';

type Account = { account_id: string; label: string; state: 'needs_recovery' | 'recovering'; started_at: string | null };

export function MailboxRecovery({ organization }: { organization: string }) {
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data: Page<Account> } | null>(null);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const key = `${organization}:${page}:${revision}`;

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Page<Account>>(organization, `/notifications/mailbox-recovery?page=${page}&limit=20`, {
      signal: controller.signal,
    }).then(data => {
      if (!controller.signal.aborted) setResult({ key, data });
    }).catch(() => { if (!controller.signal.aborted) setFailed('Could not load mailbox recovery.'); });
    return () => controller.abort();
  }, [key, organization, page]);

  async function begin(account: Account) {
    setBusy(true);
    setFailed('');
    try {
      await scopedRequest(organization, `/notifications/mailbox-recovery/${account.account_id}/start`, jsonCommand('POST', {}));
      setRevision(value => value + 1);
    } catch {
      setFailed('Could not start recovery. Refresh to see the current mailbox state.');
    } finally {
      setBusy(false);
    }
  }

  const data = result?.key === key ? result.data : null;
  return <section aria-label="Mailbox history recovery" className="space-y-2 rounded border p-4">
    <h2 className="text-lg font-semibold">Mailbox history recovery</h2>
    <button className={button} onClick={() => { setFailed(''); setRevision(value => value + 1); }}>Refresh recovery status</button>
    {failed && <p role="alert">{failed}</p>}
    {!data ? !failed && <p role="status">Loading mailbox recovery…</p> : <>
      <p role="status">{data.total ? `${data.total} mailboxes awaiting recovery` : 'No mailboxes awaiting recovery'}</p>
      {data.items.map(account => {
        const needsImapBinding = /^imap-[a-f0-9]{64}$/.test(account.label);
        return <article key={account.account_id} className="space-y-1 rounded border p-3">
        <h3 className="font-semibold">{needsImapBinding ? 'Hostinger mailbox needs a new binding' : account.state === 'recovering' ? 'Recovery in progress' : 'History cursor expired'}</h3>
        <p className="break-all">Mailbox {account.account_id} · Label {account.label}</p>
        {account.started_at && <time dateTime={account.started_at}>{new Date(account.started_at).toLocaleString()}</time>}
        {needsImapBinding && <p>Ask the mailbox administrator to verify the folder and approve a new UID scope.</p>}
        {!needsImapBinding && account.state === 'needs_recovery' && <button className={button} disabled={busy} onClick={() => void begin(account)}>Authorize mailbox recovery</button>}
      </article>;
      })}
      {data.total > 20 && <div className="flex flex-wrap items-center gap-3">
        <button className={button} disabled={page===1} onClick={() => setPage(page-1)}>Previous mailboxes</button>
        <span>Page {page}</span>
        <button className={button} disabled={page*20>=data.total} onClick={() => setPage(page+1)}>Next mailboxes</button>
      </div>}
    </>}
  </section>;
}
