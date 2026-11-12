import type { NextConfig } from "next";
import { apiOrigin } from './lib/api-origin.mjs';
apiOrigin(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV === 'production');
const nextConfig: NextConfig = { output: 'standalone', turbopack: { root: import.meta.dirname } };
export default nextConfig;
