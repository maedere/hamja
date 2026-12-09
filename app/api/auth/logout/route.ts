import { NextResponse } from 'next/server';
import { USER_SESSION_COOKIE, buildCookieOptions } from '@/lib/security';

export async function POST() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(USER_SESSION_COOKIE, '', buildCookieOptions(0));
  return res;
}
