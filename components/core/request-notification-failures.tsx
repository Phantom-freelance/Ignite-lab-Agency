'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useCoreAuth} from '@/context/core-auth';
import {scopedRequest} from '@/lib/core-http';
export function RequestNotificationFailures({recordId}:{recordId:string}){
 const {user}=useCoreAuth();const [revision,setRevision]=useState(0),[stored,setStored]=useState<{key:string;total:number}|null>(null),[failure,setFailure]=useState('');
 const owner=user?.roles.includes('owner'),key=JSON.stringify([user?.id,user?.organization_id,user?.roles,recordId,revision]);
 useEffect(()=>{let active=true;if(owner&&revision)scopedRequest<{total:number}>(user?.organization_id,`/notification-jobs?record_id=${encodeURIComponent(recordId)}&state=dead_letter&limit=1`).then(d=>{if(active){setStored({key,total:d.total});setFailure('');}}).catch(()=>{if(active)setFailure(key);});return()=>{active=false;};},[owner,revision,key,recordId,user?.organization_id]);
 if(!owner)return null;
 return <div className="space-y-2"><button className="underline" onClick={()=>setRevision(r=>r+1)}>Check notification failures</button>{!revision?<p>In-app job failures have not been checked.</p>:failure===key?<p role="alert">Notification failure check unavailable. Try again; this does not mean zero failures.</p>:stored?.key!==key?<p role="status">Checking notification failures…</p>:<p role="status">{stored.total} failed in-app notification jobs recorded. <Link className="underline" href={`/dashboard/notification-jobs?record_id=${encodeURIComponent(recordId)}`}>Review request notification jobs</Link> Counts can change; replay requires current owner review.</p>}</div>;
}
