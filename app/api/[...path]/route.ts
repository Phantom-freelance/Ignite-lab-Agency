import { proxyCore } from '@/lib/core-proxy.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) { return proxyCore(request,(await context.params).path); }
export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
