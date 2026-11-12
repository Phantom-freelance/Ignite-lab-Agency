# Jobnme website configuration (foundation checkpoint)

Build/install at this repository root. The nested client/ scaffold and render.yaml historical backend example are not website deployment roots. Supported/tested Node 22.23.5, npm 10.9.9; use npm ci, npm run check. Vercel framework: Next.js; root: repository root; build: npm run check. CI runs the checks separately from deployment.

NEXT_PUBLIC_API_URL is the core API **origin only**, without /api or a trailing path; local http://localhost:5000, hosted HTTPS. Set it before building. Browser bundles cannot acquire a new value from runtime-only environment settings. All API consumers append /api once via lib/api-config.ts. NEXT_PUBLIC_SITE_URL is the real website origin; NEXT_PUBLIC_TASK_MANAGER_URL is the staff origin (local http://localhost:3001).

No hosted environment exists yet. Separate fresh staging/production Supabase/Auth/Storage, secrets and resources are mandatory. Foundation builds prove compilation only: customer API consolidation/auth/ownership, form persistence and payment reconciliation are open. Prototype admin routes return 404. Recovery endpoints return 503 until managed auth replaces the insecure legacy flow. Do not advertise this checkpoint as an operational portal.

For Docker, pass NEXT_PUBLIC_API_URL as an HTTPS build argument. The image uses the standalone Next output and excludes private env files from context. Docker build/run has not been tested here because the local engine is stopped. No production deployment is authorized by this document.
