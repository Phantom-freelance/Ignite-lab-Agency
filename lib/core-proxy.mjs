import { apiOrigin } from './api-origin.mjs';

const sessionNames = new Set(['jobnme_access','jobnme_org','jobnme_pkce','__Host-jobnme_access','__Host-jobnme_org','__Host-jobnme_pkce']);
export async function proxyCore(request, parts, options = {}) {
  if (!Array.isArray(parts) || parts.length > 6 || parts.some((part) => !/^[A-Za-z0-9_-]{1,100}$/.test(part))) return Response.json({error:'invalid_path'},{status:400});
  let origin;
  try { origin=apiOrigin(options.origin ?? process.env.CORE_API_ORIGIN ?? process.env.NEXT_PUBLIC_API_URL,options.production ?? process.env.NODE_ENV==='production'); }
  catch { return Response.json({error:'api_not_configured'},{status:503}); }
  const target=new URL(`/api/${parts.map(encodeURIComponent).join('/')}`,origin);target.search=new URL(request.url).search;
  const headers=new Headers();
  for (const name of ['origin','content-type','idempotency-key','x-organization-id']) if(request.headers.has(name)) headers.set(name,request.headers.get(name));
  const cookie=(request.headers.get('cookie')||'').split(';').filter((entry)=>sessionNames.has(entry.trim().split('=')[0])).join(';');
  if(cookie)headers.set('cookie',cookie);
  let body;
  if(!['GET','HEAD'].includes(request.method)) {
    const reader=request.body?.getReader();const chunks=[];let size=0;
    if(reader)for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144){await reader.cancel();return Response.json({error:'invalid_request'},{status:413});}chunks.push(value);}
    if(size){body=new Uint8Array(size);let position=0;for(const chunk of chunks){body.set(chunk,position);position+=chunk.byteLength;}}
  }
  try {
    const response=await (options.fetchImpl||fetch)(target,{method:request.method,headers,body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
    const resultHeaders=new Headers({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
    for(const name of ['content-type','retry-after','content-disposition','x-content-type-options','content-security-policy'])if(response.headers.has(name))resultHeaders.set(name,response.headers.get(name));
    for(const value of response.headers.getSetCookie())if(sessionNames.has(value.split('=')[0]))resultHeaders.append('set-cookie',value);
    return new Response(response.body,{status:response.status,headers:resultHeaders});
  } catch { return Response.json({error:'api_unavailable'},{status:502,headers:{'Cache-Control':'no-store'}}); }
}
