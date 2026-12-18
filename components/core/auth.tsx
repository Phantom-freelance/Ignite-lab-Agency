"use client";
import Brand from "@/components/Brand"
import { useEffect, useState, useRef, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useCoreAuth } from '@/context/core-auth';
import { coreRequest,jsonCommand,type SessionUser } from '@/lib/core-http';

export const field='w-full rounded border border-gray-400 bg-transparent p-2';
export const button='rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50';
function Failure({message}:{message:string}) { return message ? <p role="alert" className="my-3 text-red-600">{message}</p> : null; }
export function OrganizationChoice() {
  const {user,chooseOrganization}=useCoreAuth(); const [error,setError]=useState('');
  if(!user || user.organizations.length<2) return null;
  return <label className="block my-3">Organization<select className={field} value={user.organization_id||''} onChange={(event)=>{void chooseOrganization(event.target.value).catch((problem)=>setError(problem.message));}}>
    <option value="" disabled>Choose an organization</option>{user.organizations.map((org)=><option key={org.id} value={org.id}>{org.name}</option>)}</select><Failure message={error}/></label>;
}
export function MfaPanel() {
  const {acceptSession}=useCoreAuth(); const [factors,setFactors]=useState<{id:string;name:string;status:string}[]>([]);
  const [factor,setFactor]=useState('');const [code,setCode]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const [enrollment,setEnrollment]=useState<{qr_code:string;secret:string}|null>(null);
  useEffect(()=>{let active=true;coreRequest<{factors:{id:string;name:string;status:string}[]}>('/auth/mfa/factors').then((data)=>{if(active){setFactors(data.factors);setFactor(data.factors[0]?.id||'');}}).catch((problem)=>{if(active)setError(problem.message);});return()=>{active=false;};},[]);
  const enroll=async()=>{setBusy(true);setError('');try{const data=await coreRequest<{factor_id:string;qr_code:string;secret:string}>('/auth/mfa/enroll',jsonCommand('POST',{}));setEnrollment(data);setFactor(data.factor_id);setFactors([{id:data.factor_id,name:'New authenticator',status:'unverified'}]);}catch(problem){setError(problem instanceof Error?problem.message:'Unable to enroll.');}finally{setBusy(false);}};
  const verify=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{const data=await coreRequest<{user:SessionUser}>('/auth/mfa/verify',jsonCommand('POST',{factor_id:factor,code}));acceptSession(data.user);setCode('');setEnrollment(null);}catch(problem){setError(problem instanceof Error?problem.message:'Unable to verify.');}finally{setBusy(false);}};
  return <section className="my-4 space-y-3 rounded border p-4"><h2 className="text-xl font-semibold">Authenticator verification</h2>
    {!factors.length && <button type="button" className={button} disabled={busy} onClick={()=>void enroll()}>Set up an authenticator</button>}
    {enrollment && <div><p>Scan this code in your authenticator. Keep the setup key private.</p><Image unoptimized width={180} height={180} alt="Authenticator setup QR code" src={enrollment.qr_code.startsWith('data:')?enrollment.qr_code:`data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrollment.qr_code)}`}/><p className="break-all font-mono">{enrollment.secret}</p></div>}
    {!!factors.length && <form onSubmit={verify} className="space-y-3"><label className="block">Authenticator<select className={field} value={factor} onChange={(event)=>setFactor(event.target.value)}>{factors.map((entry)=><option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <label className="block">Six-digit code<input className={field} value={code} onChange={(event)=>setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required/></label><button className={button} disabled={busy}>{busy?'Verifying…':'Verify'}</button></form>}
    <Failure message={error}/></section>;
}
export function SignInPanel() {
  const auth=useCoreAuth(); const router=useRouter();const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{const user=await auth.login(email,password);setPassword('');if(user.organization_id&&!user.mfa_required)router.replace('/dashboard');}catch(problem){setError(problem instanceof Error?problem.message:'Unable to sign in.');}finally{setBusy(false);}};
  return <main className="mx-auto min-h-screen max-w-lg p-6 pt-16"><div className="mb-6"><Brand /></div><h1 className="text-3xl font-bold">Sign in to Novesix</h1><p className="my-3">Use your invited account. Your organization controls access.</p>
    <Failure message={error||auth.error}/>{auth.loading?<p>Checking session…</p>:auth.user?<><p>Signed in as {auth.user.email}</p><OrganizationChoice/>{auth.user.mfa_required&&<MfaPanel/>}{auth.isAuthenticated&&<Link className={button} href="/dashboard">Open workspace</Link>}<button className="ml-3 underline" onClick={()=>void auth.logout().catch((problem)=>setError(problem.message))}>Sign out</button></>:
    <form onSubmit={submit} className="space-y-4"><label className="block">Email<input className={field} type="email" autoComplete="username" value={email} onChange={(event)=>setEmail(event.target.value)} required maxLength={254}/></label><label className="block">Password<input className={field} type="password" autoComplete="current-password" value={password} onChange={(event)=>setPassword(event.target.value)} required maxLength={1024}/></label><button className={button} disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>}
    <p className="mt-6"><Link className="underline" href="/auth/forgot-password">Recover your account</Link></p><Link className="underline" href="/">Back to website</Link></main>;
}
export function RecoveryRequest() {
  const [email,setEmail]=useState('');const [message,setMessage]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{const data=await coreRequest<{message:string}>('/auth/forgot-password',jsonCommand('POST',{email}));setMessage(data.message);}catch(problem){setError(problem instanceof Error?problem.message:'Unable to request recovery.');}finally{setBusy(false);}};
  return <main className="mx-auto max-w-lg p-6 pt-16"><h1 className="text-3xl font-bold">Recover your account</h1><form onSubmit={submit} className="my-4 space-y-3"><label className="block">Email<input className={field} type="email" value={email} onChange={(event)=>setEmail(event.target.value)} required/></label><button className={button} disabled={busy}>Request recovery instructions</button></form><p role="status">{message}</p><Failure message={error}/></main>;
}
export function PasswordRecovery() {
  const auth=useCoreAuth();const [password,setPassword]=useState('');const [message,setMessage]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const {acceptSession}=auth;
  const grant=useRef<Promise<{user:SessionUser}>|null>(null);
  useEffect(()=>{let active=true;if(!grant.current){const code=new URLSearchParams(window.location.search).get('code');if(!code)return;history.replaceState(null,'','/auth/reset-password');grant.current=coreRequest<{user:SessionUser}>('/auth/recovery',jsonCommand('POST',{code}));}
    grant.current.then((data)=>{if(active){acceptSession(data.user);setMessage('Recovery verified. Choose a new password.');}}).catch((problem)=>{if(active)setError(problem.message);});return()=>{active=false;};
  },[acceptSession]);
  const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{await coreRequest('/auth/reset-password',jsonCommand('POST',{password}));auth.acceptSession(null);setPassword('');setMessage('Password updated. Sign in again on your devices.');}catch(problem){setError(problem instanceof Error?problem.message:'Unable to update password.');}finally{setBusy(false);}};
  return <main className="mx-auto max-w-lg p-6 pt-16"><h1 className="text-3xl font-bold">Set a new password</h1><p role="status" className="my-3">{message}</p><Failure message={error}/>{auth.user?.mfa_required?<MfaPanel/>:auth.user?<form onSubmit={submit} className="space-y-3"><label className="block">New password<input className={field} type="password" autoComplete="new-password" minLength={12} maxLength={1024} value={password} onChange={(event)=>setPassword(event.target.value)} required/></label><button className={button} disabled={busy}>Update password</button></form>:<p>Open a recovery link in the browser where you requested it.</p>}<Link className="mt-5 inline-block underline" href={auth.loginPath}>Return to sign in</Link></main>;
}
