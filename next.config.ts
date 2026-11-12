import type { NextConfig } from "next";
import { apiOrigin } from './lib/api-origin.mjs';
apiOrigin(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV === 'production');
const nextConfig: NextConfig = {
  output: 'standalone', turbopack: { root: import.meta.dirname },
  logging: { incomingRequests: { ignore: [/^\/auth\/reset-password(?:\?|$)/] } },
  async headers() { return [{ source: '/auth/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] }]; },
};
export default nextConfig;
