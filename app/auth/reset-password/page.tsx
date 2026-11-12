import Link from 'next/link';
export default function ResetPassword() {
  return <main className="min-h-screen bg-black text-white p-12"><h1>Account recovery</h1>
    <p>Account recovery is not configured. Contact the account owner for help.</p>
    <Link href="/auth/signin">Return to sign in</Link></main>;
}
