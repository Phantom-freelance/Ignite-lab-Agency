'use client';
import {useEffect,useId,useState,type FormEvent} from 'react';
import {useCoreAuth} from '@/context/core-auth';
import {scopedRequest,jsonCommand,type Page} from '@/lib/core-http';
import type {Employee,Evidence} from '@/lib/review-contract';
import {button,field} from './auth';

function EmployeeForm({employee,saved}:{employee?:Employee;saved:()=>void}){
 const evidenceId=useId();
 const {user}=useCoreAuth();const [id]=useState(()=>employee?.id||crypto.randomUUID());
 const [name,setName]=useState(employee?.display_name||'');const [skills,setSkills]=useState(employee?.skills.join(', ')||'');
 const [evidence,setEvidence]=useState<Evidence[]>(employee?.evidence.length?employee.evidence:[{claim:'',reference:''}]);
 const [active,setActive]=useState(employee?.active||false),[verified,setVerified]=useState(employee?.verified||false);
 const [hours,setHours]=useState(employee?.weekly_hours||0),[until,setUntil]=useState(employee?.available_until?.slice(0,16)||'');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{
  await scopedRequest(user?.organization_id,'/employees/'+id,jsonCommand('PUT',{expected_version:employee?.version||0,display_name:name,skills:skills.split(',').map((s)=>s.trim()).filter(Boolean),evidence:evidence.filter((e)=>e.claim||e.reference),active,verified,weekly_hours:hours,available_until:until?new Date(until+'Z').toISOString():null}));saved();
 }catch(problem){setError(problem instanceof Error?problem.message:'Unable to save employee.');}finally{setBusy(false);}};
 return <form aria-label={employee?'Edit '+(employee.display_name||'employee'):'New employee'} onSubmit={submit} className="space-y-3 rounded border bg-white p-4"><fieldset disabled={busy} className="space-y-3"><h2 className="text-xl font-semibold">{employee?'Edit employee':'Add a real employee'}</h2>
  <p>Record only consented identity and approved facts. This creates no login, marketplace seat or delivery-freelancer profile.</p>
  <label className="block">Employee name<input className={field} value={name} onChange={(e)=>setName(e.target.value)} required maxLength={200}/></label>
  <label className="block">Skills (comma separated)<input className={field} value={skills} onChange={(e)=>setSkills(e.target.value)} maxLength={3000}/></label>
  {evidence.map((item,index)=><fieldset key={index} className="space-y-2 rounded border p-3"><legend>Evidence {index+1}</legend><div><label htmlFor={evidenceId+index}>Factual claim</label><textarea id={evidenceId+index} className={field} value={item.claim} onChange={(e)=>setEvidence(evidence.map((v,i)=>i===index?{...v,claim:e.target.value}:v))} maxLength={2000}/></div>
   <label className="block">Supporting HTTPS reference<input type="url" className={field} value={item.reference} onChange={(e)=>setEvidence(evidence.map((v,i)=>i===index?{...v,reference:e.target.value}:v))} maxLength={2000}/></label><button type="button" className="underline" onClick={()=>setEvidence(evidence.filter((_,i)=>i!==index))}>Remove evidence {index+1}</button></fieldset>)}
  <button type="button" className="underline" disabled={evidence.length>=30} onClick={()=>setEvidence([...evidence,{claim:'',reference:''}])}>Add evidence</button>
  <label className="block">Available hours per week<input className={field} type="number" min={0} max={168} value={hours} onChange={(e)=>setHours(Number(e.target.value))} required/></label>
  <label className="block">Availability valid until (UTC)<input className={field} type="datetime-local" value={until} onChange={(e)=>setUntil(e.target.value)}/></label>
  <label className="block"><input type="checkbox" checked={active} onChange={(e)=>setActive(e.target.checked)}/> Active employee</label>
  <label className="block"><input type="checkbox" checked={verified} onChange={(e)=>setVerified(e.target.checked)}/> I have reviewed the identity, skills and supporting facts for representation</label>
  <button className={button} disabled={busy}>{busy?'Saving…':'Save employee'}</button>{error&&<p role="alert" className="text-red-700">{error} Reload before resolving a version conflict.</p>}
 </fieldset></form>;
}
function EmployeeHistory({employeeId}:{employeeId:string}){
 const {user}=useCoreAuth();const [entries,setEntries]=useState<{version:number;actor_profile_id:string;created_at:string;after_value:Employee}[]|null>(null);const [error,setError]=useState('');
 const load=async()=>{try{setEntries(await scopedRequest(user?.organization_id,`/employees/${employeeId}/history`));}catch(problem){setError(problem instanceof Error?problem.message:'Unable to load history.');}};
 return <details onToggle={(e)=>{if(e.currentTarget.open&&!entries)void load();}}><summary className="cursor-pointer underline">Employee history</summary>{error&&<p role="alert">{error}</p>}{entries?.map((entry)=><div key={entry.version} className="my-3 border-t pt-2"><p>Version {entry.version} · {entry.created_at} · Actor {entry.actor_profile_id}</p><p>{entry.after_value.display_name} · {entry.after_value.active?'Active':'Inactive'} · {entry.after_value.verified?'Facts reviewed':'Unreviewed'} · {entry.after_value.weekly_hours} hours/week</p><p>Skills: {entry.after_value.skills.join(', ')}</p>{entry.after_value.evidence.map((e,i)=><p key={i} className="break-words">{e.claim} — {e.reference}</p>)}</div>)}</details>;
}
export function EmployeesWorkspace(){
 const {user}=useCoreAuth();const [page,setPage]=useState(1),[revision,setRevision]=useState(0),[editing,setEditing]=useState<string|null>(null);
 const [stored,setStored]=useState<{key:string;data:Page<Employee>}|null>(null),[failure,setFailure]=useState<{key:string;message:string}|null>(null);
 const key=JSON.stringify([user?.id,user?.organization_id,user?.roles,page,revision]);
 useEffect(()=>{let active=true;scopedRequest<Page<Employee>>(user?.organization_id,`/employees?page=${page}&limit=20`).then((data)=>{if(active)setStored({key,data});}).catch((error)=>{if(active)setFailure({key,message:error.message});});return()=>{active=false;};},[key,page,user?.organization_id]);
 const data=stored?.key===key?stored.data:null;const saved=()=>{setEditing(null);setRevision(revision+1);};
 return <section className="space-y-5"><h1 className="text-3xl font-bold">Employee evidence</h1><p>Represented employees, assigned VAs and delivery freelancers are separate relationships. Reviewed facts and current availability are required for draft approval.</p>
  {failure?.key===key?<p role="alert">{failure.message}</p>:!data?<p role="status">Loading employees…</p>:<><EmployeeForm key={'new:'+key} saved={saved}/><p>{data.total} employee records</p>{data.items.map((e)=><article key={e.id+':'+e.version} className="space-y-3 rounded border p-4"><h2 className="text-xl font-semibold">{e.display_name||'Employee evidence not yet entered'}</h2><p>Version {e.version} · {e.ready_for_representation?'Ready for representation':'Needs evidence or availability review'}</p><p>Skills: {e.skills.join(', ')||'Not recorded'} · {e.weekly_hours} hours/week</p><p>Availability valid until: {e.available_until||'Not recorded'}</p><button className="underline" onClick={()=>setEditing(editing===e.id?null:e.id)}>Edit {e.display_name||'employee'}</button>{editing===e.id&&<EmployeeForm employee={e} saved={saved}/>}<EmployeeHistory employeeId={e.id}/></article>)}
   <div className="flex gap-4"><button className={button} disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page}</span><button className={button} disabled={page*data.limit>=data.total} onClick={()=>setPage(page+1)}>Next</button></div></>}
 </section>;
}
