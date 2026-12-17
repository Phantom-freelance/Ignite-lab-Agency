"use client";
import {useId,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {coreRequest,jsonCommand} from '@/lib/core-http';
const input='mt-2 block w-full rounded-xl border border-zinc-600 bg-zinc-900 p-4 text-white focus:outline-2 focus:outline-yellow-400';
export function PublicIntake({kind='contact'}:{kind?:'contact'|'hire'|'partner'}){
 const serviceId=useId();
 const [values,setValues]=useState({name:'',email:'',phone:'',service:'',message:'',skills:'',availability:'',portfolio:'',website:''});
 const [consent,setConsent]=useState(false);const [key,setKey]=useState(()=>crypto.randomUUID());const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [receipt,setReceipt]=useState('');
 const partner=kind==='partner';
 const update=(name:keyof typeof values,value:string)=>{setValues((current)=>({...current,[name]:value}));setReceipt('');};
 const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');setReceipt('');
  const {name,email,phone,message,website,service,skills,availability,portfolio}=values;
  try{const result=await coreRequest<{received:boolean;receipt_id:string}>('/public/submissions',{...jsonCommand('POST',{kind,name,email,phone,message,website,consent,notice_version:'public-intake-v1',...(partner?{skills,availability,portfolio}:{service})}),headers:{'Idempotency-Key':key}},false);
   if(result.received!==true||!result.receipt_id)throw new Error('Receipt was not confirmed. Keep your details and try again.');
   setReceipt(result.receipt_id);setValues({name:'',email:'',phone:'',service:'',message:'',skills:'',availability:'',portfolio:'',website:''});setConsent(false);setKey(crypto.randomUUID());
  }catch(problem){setError(problem instanceof Error?problem.message:'Your submission could not be confirmed. Keep your details and try again.');}finally{setBusy(false);}
 };
 return <section className="mx-auto max-w-3xl px-6 py-16 text-white"><h1 className="text-4xl font-bold">{partner?'Apply as a delivery partner':kind==='hire'?'Tell us about your project':'Contact Novesix'}</h1>
  <p className="my-5 text-zinc-300">{partner?'Share your skills and availability for review. Applying does not create an account, job offer or approved partner status.':'Share your inquiry for our team to review. A quote, scope and payment arrangements follow a separate agreement.'}</p>
  <form onSubmit={submit} className="space-y-5"><fieldset disabled={busy} className="space-y-5">
   <label className="block">Your name<input className={input} value={values.name} onChange={(e)=>update('name',e.target.value)} autoComplete="name" required maxLength={200}/></label>
   <label className="block">Email<input className={input} type="email" value={values.email} onChange={(e)=>update('email',e.target.value)} autoComplete="email" required maxLength={254}/></label>
   <label className="block">Phone (optional)<input className={input} type="tel" value={values.phone} onChange={(e)=>update('phone',e.target.value)} autoComplete="tel" maxLength={50}/></label>
   {partner?<><label className="block">Skills<textarea className={input} value={values.skills} onChange={(e)=>update('skills',e.target.value)} maxLength={2000} required/></label>
    <label className="block">Availability<textarea className={input} value={values.availability} onChange={(e)=>update('availability',e.target.value)} maxLength={1000} required/></label>
    <label className="block">Portfolio URL (optional, HTTPS)<input className={input} type="url" value={values.portfolio} onChange={(e)=>update('portfolio',e.target.value)} maxLength={2000} placeholder="https://"/></label></>:
    <div><label htmlFor={serviceId}>Service</label><select id={serviceId} className={input} value={values.service} onChange={(e)=>update('service',e.target.value)} required><option value="">Choose a service</option>{['Web development','Mobile apps','Design','Branding','Marketing','Content','Other'].map((service)=><option key={service}>{service}</option>)}</select></div>}
   <label className="block">{partner?'About your experience':'Your inquiry'}<textarea className={input} rows={6} value={values.message} onChange={(e)=>update('message',e.target.value)} required maxLength={20000}/></label>
   <div className="hidden" aria-hidden="true"><label>Leave this field empty<input tabIndex={-1} autoComplete="off" value={values.website} onChange={(e)=>update('website',e.target.value)}/></label></div>
   <label className="flex items-start gap-3"><input className="mt-1" type="checkbox" checked={consent} onChange={(e)=>setConsent(e.target.checked)} required/><span>I agree that Novesix may store these details to review this {partner?'application':'inquiry'} and contact me about it. This does not subscribe me to marketing. <Link className="underline" href="/privacy">Privacy information</Link>.</span></label>
   <button className="rounded-full bg-yellow-400 px-8 py-4 font-bold text-black disabled:opacity-50" disabled={busy}>{busy?'Saving…':partner?'Send application':'Send inquiry'}</button>
  </fieldset></form>
  {error&&<p role="alert" className="mt-6 text-red-300">{error} Your entered details are retained. Retry unchanged details if the result was uncertain.</p>}
  {receipt&&<p role="status" className="mt-6 break-words text-green-300">{partner?'Application':'Inquiry'} received for review. Receipt: {receipt}. {partner?'This is not an approval or job offer.':'This does not confirm a quote or payment.'}</p>}
 </section>;
}
