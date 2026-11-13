"use client";
import {useEffect,useId,useState} from 'react';
import Link from 'next/link';
import {useCoreAuth} from '@/context/core-auth';
import {scopedRequest,type Page} from '@/lib/core-http';
import {PartnerReviewPanel} from './partner-review';
type Submission={id:string;kind:string;name:string;email:string;received_at:string;record_id:string|null};
type Detail={id:string;kind:string;received_at:string;record_id:string|null;consent_notice:string;payload:Record<string,string|boolean>};
export function WebsiteInbox(){
 const kindId=useId();
 const {user}=useCoreAuth();const [page,setPage]=useState(1);const [kind,setKind]=useState('');
 const [stored,setStored]=useState<{key:string;data:Page<Submission>}|null>(null);const [failure,setFailure]=useState<{key:string;message:string}|null>(null);
 const key=JSON.stringify([user?.id,user?.organization_id,user?.roles,page,kind]);
 useEffect(()=>{let active=true;const query=new URLSearchParams({page:String(page),limit:'20'});if(kind)query.set('kind',kind);
  scopedRequest<Page<Submission>>(user?.organization_id,'/submissions?'+query).then((data)=>{if(active)setStored({key,data});}).catch((error)=>{if(active)setFailure({key,message:error.message});});return()=>{active=false;};
 },[user?.organization_id,page,kind,key]);
 const data=stored?.key===key?stored.data:null;
 return <section className="space-y-5"><h1 className="text-3xl font-bold">Website inbox</h1><p>Original inquiries and partner applications received for review. Applications require separate vetting and onboarding.</p>
  <div><label htmlFor={kindId}>Submission type</label><select id={kindId} className="ml-3 rounded border p-2" value={kind} onChange={(e)=>{setKind(e.target.value);setPage(1);}}><option value="">All</option>{['contact','hire','partner'].map((value)=><option key={value}>{value}</option>)}</select></div>
  {failure?.key===key?<p role="alert">{failure.message}</p>:!data?<p role="status">Loading submissions…</p>:<><p>{data.total} submissions</p><div className="overflow-x-auto"><table className="w-full border bg-white text-left"><thead><tr>{['Name','Email','Type','Received','Details'].map((value)=><th className="p-3" key={value}>{value}</th>)}</tr></thead><tbody>{data.items.map((item)=><tr key={item.id} className="border-t"><td className="p-3">{item.name}</td><td className="p-3">{item.email}</td><td className="p-3">{item.kind}</td><td className="p-3">{new Date(item.received_at).toLocaleString()}</td><td className="p-3"><Link className="underline" href={'/dashboard/inbox/'+item.id}>Review submission</Link></td></tr>)}</tbody></table></div>
  {!data.items.length&&<p>No submissions match this filter.</p>}<div className="flex gap-4"><button disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page}</span><button disabled={page*data.limit>=data.total} onClick={()=>setPage(page+1)}>Next</button></div></>}
 </section>;
}
export function WebsiteSubmission({submissionId}:{submissionId:string}){
 const {user}=useCoreAuth();const key=JSON.stringify([user?.id,user?.organization_id,user?.roles,submissionId]);
 const [stored,setStored]=useState<{key:string;data:Detail}|null>(null);const [failure,setFailure]=useState<{key:string;message:string}|null>(null);
 useEffect(()=>{let active=true;scopedRequest<Detail>(user?.organization_id,'/submissions/'+encodeURIComponent(submissionId)).then((data)=>{if(active)setStored({key,data});}).catch((error)=>{if(active)setFailure({key,message:error.message});});return()=>{active=false;};},[user?.organization_id,submissionId,key]);
 if(failure?.key===key)return <p role="alert">{failure.message}</p>;const data=stored?.key===key?stored.data:null;if(!data)return <p role="status">Loading submission…</p>;
 const labels:Record<string,string>={name:'Name',email:'Email',phone:'Phone',service:'Service',skills:'Skills',availability:'Availability',portfolio:'Portfolio URL',message:'Original message'};
 return <article className="space-y-5"><Link href="/dashboard/inbox" className="underline">Back to website inbox</Link><h1 className="break-words text-3xl font-bold">{String(data.payload.name)}</h1><p>{data.kind} · Received {new Date(data.received_at).toLocaleString()}</p>
  <dl className="space-y-4 rounded border bg-white p-5">{Object.entries(labels).filter(([field])=>data.payload[field]!==undefined).map(([field,label])=><div key={field}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap break-words">{String(data.payload[field]||'Not provided')}</dd></div>)}</dl>
  <p>Consent recorded for this submission: {data.payload.consent===true?'Yes':'No'} · Notice {data.consent_notice}. No marketing subscription.</p>
  {data.record_id?<Link className="underline" href={'/dashboard/orders/'+data.record_id}>Open linked inquiry</Link>:<p>Partner application received. Internal review and any owner identity link are recorded below. Onboarding, terms and account access remain separate.</p>}
  {data.kind==='partner'&&<PartnerReviewPanel applicationId={submissionId}/>}
 </article>;
}
