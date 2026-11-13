'use client';
import {useEffect,useId,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {useCoreAuth} from '@/context/core-auth';
import {scopedRequest,jsonCommand,type Page} from '@/lib/core-http';
import type {Employee,DraftHistory} from '@/lib/review-contract';
import {button,field} from './auth';
import {GenerationPanel} from './generation';

function DraftEditor({history,employees,recordId,saved}:{history:DraftHistory;employees:Employee[];recordId:string;saved:()=>void}){
 const {user}=useCoreAuth();const employeeSelect=useId();const textId=useId();const noteId=useId();const latest=history.drafts.at(-1);
 const [content,setContent]=useState(latest?.draft.text||''),[employee,setEmployee]=useState(latest?.employee_snapshot?.id||'');
 const [note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const save=async(e:FormEvent)=>{e.preventDefault();setBusy(true);setError('');try{await scopedRequest(user?.organization_id,`/tasks/${recordId}/drafts`,jsonCommand('POST',{expected_version:history.record_version,text:content,employee_id:employee||null}));saved();}catch(problem){setError(problem instanceof Error?problem.message:'Unable to save draft.');}finally{setBusy(false);}};
 const review=async(state:string)=>{if(!latest)return;setBusy(true);setError('');try{await scopedRequest(user?.organization_id,`/tasks/${recordId}/drafts/review`,jsonCommand('POST',{expected_version:history.record_version,draft_id:latest.id,review_sequence:history.review_sequence,state,note}));saved();}catch(problem){setError(problem instanceof Error?problem.message:'Unable to record review.');}finally{setBusy(false);}};
 const terminal=['approved','rejected','needs_review'].includes(history.state);
 return <fieldset disabled={busy} className="space-y-4"><form onSubmit={save} className="space-y-3"><div><label htmlFor={textId}>Draft text</label><textarea id={textId} className={field} rows={7} value={content} onChange={(e)=>setContent(e.target.value)} required maxLength={20000}/></div>
  <div><label htmlFor={employeeSelect}>Represented employee</label><select id={employeeSelect} className={field} value={employee} onChange={(e)=>setEmployee(e.target.value)}><option value="">Not selected — approval unavailable</option>{employees.map((e)=><option key={e.id} value={e.id}>{e.display_name||'Unreviewed employee'} · {e.ready_for_representation?'Ready':'Needs review'}</option>)}</select></div>
  <p>Saving creates a new unreviewed version, including after approval or rejection. It does not send a message.</p><button className={button} disabled={busy}>Save new draft version</button></form>
  {latest&&<div className="space-y-3"><p>Review applies to saved version {latest.version}. Save any text or employee changes before reviewing.</p><div><label htmlFor={noteId}>Review note</label><textarea id={noteId} className={field} value={note} onChange={(e)=>setNote(e.target.value)} maxLength={2000}/></div>
   {terminal?<p>Save a new draft version to reopen review.</p>:<div className="flex flex-wrap gap-3">{['approved','rejected','escalated'].map((state)=><button type="button" className={button} key={state} disabled={busy||!note.trim()||state===history.state||content!==latest.draft.text||employee!==(latest.employee_snapshot?.id||'')} onClick={()=>void review(state)}>{state==='approved'?'Approve internally':state==='rejected'?'Reject draft':'Escalate review'}</button>)}</div>}
  </div>}{error&&<p role="alert" className="text-red-700">{error} Your text remains here. Reload and review any changed version before trying again.</p>}
 </fieldset>;
}
export function DraftReviewPanel({recordId,refresh}:{recordId:string;refresh:()=>void}){
 const {user}=useCoreAuth();const [stored,setStored]=useState<{key:string;history:DraftHistory;employees:Employee[]}|null>(null),[failure,setFailure]=useState<{key:string;message:string}|null>(null);
 const key=JSON.stringify([user?.id,user?.organization_id,user?.roles,recordId]);
 useEffect(()=>{let active=true;const load=async()=>{
  const history=await scopedRequest<DraftHistory>(user?.organization_id,`/tasks/${recordId}/drafts`);
  const employees:Employee[]=[];let page=1;let total=0;
  do{const batch=await scopedRequest<Page<Employee>>(user?.organization_id,`/employees?page=${page}&limit=100`);employees.push(...batch.items);total=batch.total;if(!batch.items.length)break;page++;}while(employees.length<total);
  if(active)setStored({key,history,employees});
 };void load().catch((error)=>{if(active)setFailure({key,message:error.message});});return()=>{active=false;};},[key,recordId,user?.organization_id]);
 const data=stored?.key===key?stored:null;
 return <section aria-label="Draft authoring and review" className="space-y-4 rounded border bg-white p-4"><h2 className="text-xl font-semibold">Draft authoring and review</h2><p>Internal review only. No client message, proposal submission, price agreement or payment action occurs here.</p><Link href="/dashboard/employees" className="underline">Manage employee evidence</Link><button className="ml-4 underline" onClick={refresh}>Reload draft history</button>
  {failure?.key===key?<p role="alert">{failure.message}</p>:!data?<p role="status">Loading draft review…</p>:<><p role="status">Current draft review: {data.history.state}</p><DraftEditor key={key+':'+data.history.record_version} history={data.history} employees={data.employees} recordId={recordId} saved={refresh}/><GenerationPanel recordId={recordId} recordVersion={data.history.record_version} employees={data.employees} refreshDraft={refresh}/>
   <h3 className="font-semibold">Draft and review history</h3>{!data.history.drafts.length&&<p>No saved drafts yet.</p>}{data.history.drafts.map((d)=><details key={d.id}><summary className="cursor-pointer underline">Draft version {d.version} · {d.origin==='human'?'Human authored':'AI generated, unreviewed when saved'}</summary><p>{d.created_at} · Actor {d.actor_profile_id||'AI worker'}</p><p>Represented employee: {d.employee_snapshot?.display_name||'Not selected'} · Evidence version {d.employee_snapshot?.version||'none'}</p><p className="whitespace-pre-wrap break-words">{d.draft.text}</p>{data.history.reviews.filter((r)=>r.draft_id===d.id).map((r)=><div className="mt-3 border-t pt-2" key={r.id}><p>{r.state} · {r.created_at} · Actor {r.actor_profile_id}</p><p className="whitespace-pre-wrap">{r.note}</p></div>)}</details>)}</>}
 </section>;
}
