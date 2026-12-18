"use client";
import Brand from "@/components/Brand"
import { useEffect,useState,type FormEvent,type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCoreAuth } from '@/context/core-auth';
import { scopedRequest,jsonCommand,type Page,type TaskRecord,type Member } from '@/lib/core-http';
import { OrganizationChoice,button,field,MfaPanel } from './auth';
import { EvaluationPanel } from './evaluation';
import {DraftReviewPanel} from './draft-review';
import {ConversationPanel} from './conversation';
import {RequestVaAssignment} from './request-va-assignment';

export function CoreShell({children}:{children:ReactNode}) {
  const auth=useCoreAuth(); const router=useRouter();const [error,setError]=useState('');
  useEffect(()=>{if(!auth.loading&&!auth.isAuthenticated&&!auth.error)router.replace(auth.loginPath);},[auth.loading,auth.isAuthenticated,auth.error,auth.loginPath,router]);
  if(auth.loading)return <p className="p-8">Checking session…</p>;
  if(!auth.isAuthenticated)return <main className="p-8"><p role="alert">{auth.error||'Sign in and complete account verification to continue.'}</p><Link className="underline" href={auth.loginPath}>Sign in</Link></main>;
  return <div className="min-h-screen bg-gray-50 text-gray-950"><header className="border-b bg-white p-4"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-5">
    <Link href="/dashboard" aria-label="Novesix dashboard"><Brand /></Link><nav className="flex flex-wrap gap-4"><Link className="underline" href="/dashboard">Requests</Link>{auth.user?.roles.some((role)=>['owner','va'].includes(role))&&<><Link className="underline" href="/dashboard/workload">Workload overview</Link><Link className="underline" href="/dashboard/inbox">Website inbox</Link><Link className="underline" href="/dashboard/conversations">Conversations</Link><Link className="underline" href="/dashboard/notifications">Notifications</Link></>}{auth.user?.roles.some((role)=>['owner','va'].includes(role))&&<Link className="underline" href="/dashboard/employees">Employee evidence</Link>}{auth.user?.roles.some((role)=>['owner','va'].includes(role))&&<Link className="underline" href="/dashboard/generation">AI settings</Link>}{auth.user?.roles.includes('freelancer')&&<><Link className="underline" href="/dashboard/onboarding">My onboarding</Link><Link className="underline" href="/dashboard/assignments">My assignments</Link></>}{auth.user?.roles.some(r=>['owner','finance'].includes(r))&&<><Link className="underline" href="/dashboard/funding">Funding reports</Link><Link className="underline" href="/dashboard/payment-routes">Payment route declarations</Link></>}<Link className="underline" href="/dashboard/settings">Account</Link>{auth.user?.roles.includes('owner')&&<Link className="underline" href="/dashboard/users">Team access</Link>}</nav><span className="ml-auto">{auth.user?.name}</span>
    <button className="underline" onClick={()=>void auth.logout().then(()=>router.replace(auth.loginPath)).catch((problem)=>setError(problem.message))}>Sign out</button></div></header>
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8"><OrganizationChoice/>{error&&<p role="alert" className="text-red-700">{error}</p>}{children}</main></div>;
}
function Pager({page,total,limit,onPage}:{page:number;total:number;limit:number;onPage:(page:number)=>void}) {
  return <div className="flex items-center gap-4"><button className={button} disabled={page<=1} onClick={()=>onPage(page-1)}>Previous</button><span>Page {page} · {total} results</span><button className={button} disabled={page*limit>=total} onClick={()=>onPage(page+1)}>Next</button></div>;
}
function ManualRequest({saved}:{saved:()=>void}) {
  const {user}=useCoreAuth();
  const [client,setClient]=useState('');const [inquiry,setInquiry]=useState('');const [platform,setPlatform]=useState('direct');
  const [key,setKey]=useState(()=>crypto.randomUUID());const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');
  const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{const record=await scopedRequest<TaskRecord>(user?.organization_id,'/tasks',{...jsonCommand('POST',{client_name:client,inquiry,platform}),headers:{'Idempotency-Key':key}});setMessage(`Saved request ${record.record_id}.`);setClient('');setInquiry('');setKey(crypto.randomUUID());saved();}catch(problem){setError(problem instanceof Error?problem.message:'Unable to save.');}finally{setBusy(false);}};
  return <details className="rounded border bg-white p-4"><summary className="cursor-pointer font-semibold">Record a manual inquiry</summary><form onSubmit={submit} className="mt-4 space-y-3"><label className="block">Client name<input className={field} value={client} onChange={(event)=>setClient(event.target.value)} required maxLength={200}/></label>
    <label className="block">Platform<select className={field} value={platform} onChange={(event)=>setPlatform(event.target.value)}>{['direct','upwork','fiverr','peopleperhour'].map((value)=><option key={value}>{value}</option>)}</select></label>
    <label className="block">Original inquiry<textarea className={field} rows={5} value={inquiry} onChange={(event)=>setInquiry(event.target.value)} required maxLength={20000}/></label><button className={button} disabled={busy}>{busy?'Saving…':'Save inquiry'}</button></form>
    <p role="status" className="mt-3">{message}</p>{error&&<p role="alert" className="text-red-700">{error}</p>}</details>;
}
export function RequestsWorkspace() {
  const {user}=useCoreAuth();const [page,setPage]=useState(1);const [search,setSearch]=useState('');const [status,setStatus]=useState('');const [revision,setRevision]=useState(0);
  const [stored,setStored]=useState<{key:string;data:Page<TaskRecord>}|null>(null);const [failure,setFailure]=useState<{key:string;message:string}|null>(null);
  const requestKey=JSON.stringify([user?.id,user?.organization_id,user?.roles,page,search,status,revision]);
  useEffect(()=>{let active=true;const query=new URLSearchParams({page:String(page),limit:'10',search});if(status)query.set('status',status);
    scopedRequest<Page<TaskRecord>>(user?.organization_id,`/tasks?${query}`).then((data)=>{if(active)setStored({key:requestKey,data});}).catch((problem)=>{if(active)setFailure({key:requestKey,message:problem.message});});return()=>{active=false;};
  },[page,search,status,requestKey,user?.organization_id]);
  const data=stored?.key===requestKey?stored.data:null;const error=failure?.key===requestKey?failure.message:'';
  const staff=user?.roles.some((role)=>['owner','va'].includes(role));
  return <section className="space-y-5"><h1 className="text-3xl font-bold">Requests</h1><p>Review the original inquiry and each request’s recorded payment and delivery status.</p>
    {staff&&<ManualRequest key={user?.organization_id} saved={()=>{setPage(1);setRevision((value)=>value+1);}}/>}
    <div className="grid gap-3 sm:grid-cols-2"><label>Search all requests<input className={field} value={search} onChange={(event)=>{setSearch(event.target.value);setPage(1);}} maxLength={200}/></label><label>Status<select className={field} value={status} onChange={(event)=>{setStatus(event.target.value);setPage(1);}}><option value="">All</option>{['inquiry','pending_payment','awaiting_review'].map((value)=><option key={value}>{value}</option>)}</select></label></div>
    {error?<p role="alert" className="text-red-700">{error}</p>:!data?<p role="status">Loading requests…</p>:<><p>{data.total} matching requests</p><div className="overflow-x-auto rounded border bg-white"><table className="w-full text-left"><thead><tr>{['Client','Platform','Status','Payment','Delivery','Details'].map((label)=><th className="p-3" key={label}>{label}</th>)}</tr></thead><tbody>
      {data.items.map((record)=><tr className="border-t" key={record.record_id}><td className="p-3">{record.client_name}</td><td className="p-3">{record.platform}</td><td className="p-3">{record.status}</td><td className="p-3">{record.payment_status}</td><td className="p-3">{record.delivery_status}</td><td className="p-3"><Link className="underline" href={`/dashboard/orders/${record.record_id}`}>Open request</Link></td></tr>)}
      {!data.items.length&&<tr><td className="p-4" colSpan={6}>No matching requests.</td></tr>}</tbody></table></div><Pager page={page} total={data.total} limit={data.limit} onPage={setPage}/></>}
  </section>;
}
function NotesEditor({record,refresh}:{record:TaskRecord;refresh:()=>void}) {
  const {user}=useCoreAuth();
  const [notes,setNotes]=useState(record.operator_notes||'');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{await scopedRequest(user?.organization_id,`/tasks/${record.record_id}`,jsonCommand('PATCH',{expected_version:record.version,operator_notes:notes}));refresh();}catch(problem){setError(problem instanceof Error?problem.message:'Unable to save notes.');}finally{setBusy(false);}};
  return <form onSubmit={submit} className="space-y-3"><label className="block">Internal operator notes<textarea className={field} value={notes} onChange={(event)=>setNotes(event.target.value)} maxLength={20000} rows={5}/></label><button className={button} disabled={busy}>Save notes</button><button type="button" className="ml-3 underline" onClick={refresh}>Reload latest record</button>{error&&<p role="alert" className="text-red-700">{error}</p>}</form>;
}
export function RequestDetail({recordId}:{recordId:string}) {
  const {user}=useCoreAuth();const [revision,setRevision]=useState(0);const [stored,setStored]=useState<{key:string;record:TaskRecord}|null>(null);const [failure,setFailure]=useState<{key:string;message:string}|null>(null);
  const requestKey=JSON.stringify([user?.id,user?.organization_id,user?.roles,recordId,revision]);
  useEffect(()=>{let active=true;scopedRequest<TaskRecord>(user?.organization_id,`/tasks/${encodeURIComponent(recordId)}`).then((record)=>{if(active)setStored({key:requestKey,record});}).catch((problem)=>{if(active)setFailure({key:requestKey,message:problem.message});});return()=>{active=false;};},[recordId,requestKey,user?.organization_id]);
  if(failure?.key===requestKey)return <p role="alert" className="text-red-700">{failure.message}</p>;
  const record=stored?.key===requestKey?stored.record:null;if(!record)return <p>Loading request…</p>;
  const staff=user?.roles.some((role)=>['owner','va'].includes(role));
  return <article className="space-y-5"><Link href="/dashboard" className="underline">Back to requests</Link><h1 className="text-3xl font-bold">{record.client_name}</h1><p>{record.platform} · {record.status} · Version {record.version}</p>
    <section className="rounded border bg-white p-4"><h2 className="font-semibold">Original inquiry</h2><p className="whitespace-pre-wrap">{record.inquiry}</p></section>
    <dl className="grid gap-4 rounded border p-4 sm:grid-cols-2"><div><dt>Payment</dt><dd>{record.payment_status}</dd></div><div><dt>Delivery</dt><dd>{record.delivery_status}</dd></div></dl>
    {record.platform==='direct'&&(staff||user?.roles.includes('client'))&&<ConversationPanel key={requestKey+':conversation'} recordId={record.record_id} assignedVa={record.assigned_operator} refresh={()=>setRevision((value)=>value+1)}/>}
    {record.platform!=='direct'&&<p>Conversation access must use an approved source-platform integration; direct portal messaging is unavailable for this marketplace request.</p>}
    {staff&&<><RequestVaAssignment key={requestKey+':assignment'} recordId={record.record_id} changed={()=>setRevision((value)=>value+1)}/><EvaluationPanel key={requestKey} recordId={record.record_id} refresh={()=>setRevision((value)=>value+1)}/><DraftReviewPanel key={requestKey+':drafts'} recordId={record.record_id} refresh={()=>setRevision((value)=>value+1)}/><NotesEditor key={`${record.record_id}:${record.version}`} record={record} refresh={()=>setRevision((value)=>value+1)}/></>}
  </article>;
}
function MemberEditor({member,saved}:{member:Member;saved:()=>void}) {
  const {user}=useCoreAuth();
  const [roles,setRoles]=useState(member.roles);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{await scopedRequest(user?.organization_id,`/members/${member.id}/roles`,jsonCommand('PATCH',{expected_version:member.version,roles}));window.dispatchEvent(new Event('jobnme-auth-changed'));saved();}catch(problem){setError(problem instanceof Error?problem.message:'Unable to change access.');}finally{setBusy(false);}};
  return <form onSubmit={submit} className="rounded border bg-white p-4"><h2 className="font-semibold">{member.name}</h2><p>{member.email} · {member.active?'Active':'Inactive'}</p><fieldset className="my-3 flex flex-wrap gap-4"><legend className="sr-only">Roles for {member.name}</legend>{['owner','va','finance','client','freelancer'].map((role)=><label key={role}><input type="checkbox" checked={roles.includes(role)} onChange={(event)=>setRoles(event.target.checked?[...roles,role]:roles.filter((value)=>value!==role))}/> {role}</label>)}</fieldset>
    {member.roles.includes('service')?<p>Service access is managed separately.</p>:<button className={button} disabled={busy||!roles.length||!member.active}>Save roles</button>}{error&&<p role="alert" className="text-red-700">{error}</p>}</form>;
}
export function MembersWorkspace() {
  const {user}=useCoreAuth();const [page,setPage]=useState(1);const [revision,setRevision]=useState(0);const [stored,setStored]=useState<{key:string;data:Page<Member>}|null>(null);const [failure,setFailure]=useState<{key:string;message:string}|null>(null);
  const requestKey=JSON.stringify([user?.id,user?.organization_id,user?.roles,page,revision]);
  useEffect(()=>{let active=true;scopedRequest<Page<Member>>(user?.organization_id,`/members?page=${page}&limit=20`).then((data)=>{if(active)setStored({key:requestKey,data});}).catch((problem)=>{if(active)setFailure({key:requestKey,message:problem.message});});return()=>{active=false;};},[page,requestKey,user?.organization_id]);
  const data=stored?.key===requestKey?stored.data:null;const error=failure?.key===requestKey?failure.message:'';
  return <section className="space-y-4"><h1 className="text-3xl font-bold">Team access</h1><p>Roles apply only to this organization. At least one active owner must remain. Invitations are managed by the organization owner.</p>{error?<p role="alert" className="text-red-700">{error}</p>:!data?<p>Loading members…</p>:<>{data.items.map((member)=><MemberEditor key={`${member.id}:${member.version}`} member={member} saved={()=>setRevision((value)=>value+1)}/>)}<Pager page={page} total={data.total} limit={data.limit} onPage={setPage}/></>}</section>;
}
export function AccountWorkspace() { const {user}=useCoreAuth();return <section><h1 className="text-3xl font-bold">Your account</h1><p className="my-3">{user?.email}</p><p>Roles: {user?.roles.join(', ')}</p><OrganizationChoice/><MfaPanel/><Link className="underline" href="/auth/forgot-password">Request a password recovery link</Link></section>; }
