import Link from 'next/link';
export default function Page() { return <main className="mx-auto max-w-lg p-8"><h1 className="text-3xl font-bold">Join Novesix</h1><p className="my-4">Account access is by invitation from your organization owner. Signing up cannot grant staff or finance access.</p><Link className="underline" href="/auth/signin">Sign in with your invited account</Link></main>; }
