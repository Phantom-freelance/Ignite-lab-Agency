'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';
import { UpworkPayoutReview } from './upwork-payout-review';

type Payout = {
  eligible: boolean; amount_minor: string | null; currency: string | null; freelancer_name: string | null;
  settlement_reference: string | null; acceptance_event_id: string | null; verification_available: boolean;
  authorization: { id: string; beneficiary_reference: string; account_reference: string } | null;
  transfer: { transfer_reference: string; transferred_at: string } | null;
};

export function UpworkPayout({ organization, project, settlement }: { organization: string; project: string; settlement?: string }) {
  const path = `/finance/upwork-milestones/${project}/payout`;
  const [payout, setPayout] = useState<Payout | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void scopedRequest<Payout>(organization, path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setPayout(value);
    }).catch(() => { if (!controller.signal.aborted) setError('Payout evidence could not be loaded.'); });
    return () => controller.abort();
  }, [organization, path, settlement, refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payout) return;
    const form = new FormData(event.currentTarget);
    const payload = payout.authorization ? { action: 'confirm', transfer_reference: form.get('reference') } : {
      action: 'authorize', beneficiary_reference: form.get('reference'), settlement_reference: payout.settlement_reference,
      acceptance_event_id: payout.acceptance_event_id,
    };
    setPending(true);
    setError('');
    try {
      setPayout(await scopedRequest<Payout>(organization, path, jsonCommand('POST', payload)));
    } catch {
      setError('Payout action could not be confirmed. Refresh its status before trying again.');
    } finally { setPending(false); }
  }

  const action = payout?.authorization ? 'Verify freelancer transfer' : 'Authorize freelancer fee';
  return <section aria-label="Upwork freelancer payout" className="space-y-2 border-t pt-3">
    <h3 className="font-semibold">Freelancer payout</h3>
    <button className="underline" onClick={() => { setError(''); setRefresh(value => value + 1); }}>Refresh payout evidence</button>
    {error && <p role="alert">{error}</p>}
    {payout?.amount_minor && <p>{payout.freelancer_name} · Accepted fee {payout.currency} {payout.amount_minor} minor units</p>}
    {payout?.authorization && <UpworkPayoutReview key={`${organization}:${project}`} organization={organization} project={project} confirmed={Boolean(payout.transfer)} />}
    {payout?.transfer ? <p role="status">Transfer confirmed · {payout.transfer.transfer_reference}</p> : payout && <>
      {payout.authorization && <>
        <p role="status">Fee authorized · Transfer confirmation pending</p>
        <p className="break-all">Transfer memo {payout.authorization.id} · Beneficiary {payout.authorization.beneficiary_reference} · Account {payout.authorization.account_reference}</p>
      </>}
      {!payout.acceptance_event_id ? <p>Confirmed client acceptance is required.</p> : !payout.eligible && <p>Refresh settlement and verify the milestone has enough available funds for the accepted fee.</p>}
      {!payout.verification_available && <p>Awaiting approved agency transfer verification.</p>}
      {payout.eligible && payout.verification_available && <form key={action} aria-label={action} onSubmit={submit} className="space-y-2">
        <label className="block">{payout.authorization ? 'Completed transfer reference' : 'Verified beneficiary reference'}<input name="reference" className={field} required maxLength={120} /></label>
        {!payout.authorization && <label className="block"><input type="checkbox" required /> I verified the beneficiary for this freelancer.</label>}
        <button className={button} disabled={pending}>{action}</button>
      </form>}
    </>}
  </section>;
}
