'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Policy = { version: number; retain_for_seconds: number | null; authorization_reference: string | null };

export function MailboxRetention({ organization, account }: { organization: string; account: string }) {
  const path=`/notifications/mailbox-retention/${account}`;
  const [open,setOpen]=useState(false);
  const [policy,setPolicy]=useState<Policy|null>(null);
  const [failure,setFailure]=useState('');
  const [saved,setSaved]=useState(false);
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);

  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    void scopedRequest<Policy>(organization,path,{signal:controller.signal}).then(data=>{
      if(!controller.signal.aborted)setPolicy(data);
    }).catch(()=>{if(!controller.signal.aborted)setFailure('Could not load mailbox retention.');});
    return ()=>controller.abort();
  },[organization,path,open,revision]);

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!policy)return;
    const values=new FormData(event.currentTarget);
    setBusy(true);
    setFailure('');
    setSaved(false);
    try{
      await scopedRequest(organization,path,jsonCommand('PUT',{
        expected_version:policy.version,retain_for_seconds:Number(values.get('seconds')),
        authorization_reference:String(values.get('reference')),
      }));
      setSaved(true);
      setRevision(value=>value+1);
    }catch{
      setFailure('Could not save the policy. Refresh to review the current version.');
    }finally{
      setBusy(false);
    }
  }

  function refresh(){
    setFailure('');
    setSaved(false);
    setPolicy(null);
    setRevision(value=>value+1);
  }

  return <div className="space-y-2">
    <button className={button} onClick={()=>setOpen(value=>!value)}>{open?'Hide header retention':'Review header retention'}</button>
    {open&&<>
      {failure&&<p role="alert">{failure}</p>}
      {saved&&<p role="status">Mailbox header retention saved.</p>}
      {policy?<form key={policy.version} aria-label="Mailbox header retention" className="space-y-2" onSubmit={submit}>
        <p>Use the approved retention period for this mailbox. Shortening it can make older headers eligible for deletion.</p>
        <label className="block">Retain headers for this many seconds
          <input className={field} type="number" name="seconds" min={1} max={2147483647} step={1} required
            defaultValue={policy.retain_for_seconds??''}/>
        </label>
        <label className="block">Authorization reference
          <input className={field} name="reference" maxLength={200} required defaultValue={policy.authorization_reference??''}/>
        </label>
        <button className={button} disabled={busy}>Save header retention</button>
      </form>:!failure&&<p role="status">Loading header retention…</p>}
      <button className={button} disabled={busy} onClick={refresh}>Refresh retention policy</button>
    </>}
  </div>;
}
