import test from 'node:test';
import assert from 'node:assert/strict';
import { proxyCore } from '../lib/core-proxy.mjs';

test('same-origin proxy forwards only the session contract and preserves secure cookie responses',async()=>{
 let called=0;
 const request=new Request('http://localhost:3001/api/tasks?search=fixture',{method:'POST',body:'{"inquiry":"untrusted"}',headers:{Origin:'http://localhost:3001','Content-Type':'application/json',Cookie:'theme=light; jobnme_access=isolated-cookie; unrelated_private=ignored',Authorization:'Bearer obsolete-token','X-Forwarded-For':'forged','Idempotency-Key':'fixture-key'}});
 const response=await proxyCore(request,['tasks'],{origin:'http://127.0.0.1:5000',production:false,fetchImpl:async(url,options)=>{
   called++;assert.equal(url.href,'http://127.0.0.1:5000/api/tasks?search=fixture');assert.equal(options.redirect,'error');
   assert.equal(options.headers.get('authorization'),null);assert.equal(options.headers.get('x-forwarded-for'),null);assert.equal(options.headers.get('cookie').trim(),'jobnme_access=isolated-cookie');assert.equal(options.headers.get('origin'),'http://localhost:3001');
   assert.equal(new TextDecoder().decode(options.body),'{"inquiry":"untrusted"}');
   const headers=new Headers({'Content-Type':'application/json'});headers.append('Set-Cookie','__Host-jobnme_access=isolated; Path=/; HttpOnly; Secure; SameSite=Lax');headers.append('Set-Cookie','other_secret=not-forwarded');
   return new Response('{"saved":true}',{status:201,headers});
 }});
 assert.equal(called,1);assert.equal(response.status,201);assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(response.headers.getSetCookie().length,1);assert.match(response.headers.getSetCookie()[0],/HttpOnly; Secure/);
});
test('proxy rejects traversal, private misconfiguration and oversized bodies before any upstream request',async()=>{
 const options={origin:'http://127.0.0.1:5000',production:false,fetchImpl:async()=>{throw new Error('must not call');}};
 assert.equal((await proxyCore(new Request('http://localhost/api/x'),['..','auth'],options)).status,400);
 assert.equal((await proxyCore(new Request('http://localhost/api/x'),['https:'],options)).status,400);
 assert.equal((await proxyCore(new Request('http://localhost/api/x'),['tasks'],{...options,production:true})).status,503);
 const large=new Request('http://localhost/api/tasks',{method:'POST',body:'x'.repeat(262145)});
 assert.equal((await proxyCore(large,['tasks'],options)).status,413);
});
