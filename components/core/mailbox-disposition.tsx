'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { jsonCommand, scopedRequest } from '@/lib/core-http';
import { button, field } from './auth';

type Decision = 'manual_follow_up' | 'dismissed';
type Review = { version: number; decision: Decision|null; note: string|null; recorded_at: string|null };

export function MailboxDisposition({ organization, account, message }: { organization:string; account:string; message:string }) {
  const query=new URLSearchParams({message});
  const path=`/notifications/mailbox-review/${account}/disposition?${query}`;
  const [open,setOpen]=useState(false);
  const [review,setReview]=useState<Review|null>(null);
  const [problem,setProblem]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  const prior=useRef<{ body:string; id:string }|null>(null);

  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    void scopedRequest<Review>(organization,path,{signal:controller.signal}).then(value=>{
      if(!controller.signal.aborted)setReview(value);
    }).catch(()=>{if(!controller.signal.aborted)setProblem('Could not load the current review decision.');});
    return ()=>controller.abort();
  },[organization,path,open,revision]);

  function refresh(){
    setProblem('');
    setRevision(value=>value+1);
  }

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!review)return;
    const values=new FormData(event.currentTarget);
    const details={expected_version:review.version,decision:String(values.get('decision')),note:String(values.get('note')).trim()};
    const body=JSON.stringify(details);
    if(prior.current?.body!==body)prior.current={body,id:crypto.randomUUID()};
    try{
      setBusy(true);
      setProblem('');
      const updated=await scopedRequest<Review>(organization,path,jsonCommand('POST',{...details,request_id:prior.current.id}));
      prior.current=null;
      setReview(updated);
      refresh();
    }catch{
      setProblem('Could not confirm this decision. Retry the same details or refresh the current review.');
    }finally{setBusy(false);}
  }

  return <div className="space-y-2">
    <button className={button} onClick={()=>setOpen(value=>!value)}>{open?'Hide notice decision':'Review notice decision'}</button>
    {open&&<>
      {problem&&<p role="alert">{problem}</p>}
      {review?<form key={review.version} aria-label="Record marketplace notice decision" onSubmit={submit} className="space-y-2">
        {review.decision&&<p role="status">{review.decision==='manual_follow_up'?'Manual follow-up needed':'Notice dismissed'}</p>}
        <label className="block">Decision<select className={field} name="decision" defaultValue={review.decision??'manual_follow_up'}>
          <option value="manual_follow_up">Manual follow-up needed</option><option value="dismissed">Dismiss notice</option>
        </select></label>
        <label className="block">Review note<input className={field} name="note" required maxLength={1000} defaultValue={review.note??''}/></label>
        <button className={button} disabled={busy}>Save notice decision</button>
      </form>:!problem&&<p role="status">Loading notice decision…</p>}
      <button className={button} disabled={busy} onClick={refresh}>Refresh notice decision</button>
    </>}
  </div>;
}
