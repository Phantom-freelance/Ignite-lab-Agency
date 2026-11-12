import { NextResponse } from 'next/server';
export async function POST() {
  return NextResponse.json({ error: 'Account recovery is not configured. Contact the account owner.' }, { status: 503 });
}
