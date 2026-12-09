import { NextResponse } from 'next/server';
import { getUserById } from '@/lib/db';
import { getUserSession, sanitizeUserForSelfOrAdmin } from '@/lib/security';

export async function GET(req: Request) {
  const session = getUserSession(req);
  try {
    if (!session) {
      return NextResponse.json(
        { success: false, authenticated: false, code: 'SESSION_REQUIRED' },
        {
          status: 401,
          headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
        }
      );
    }

    const user = await getUserById(session.uid);
    if (!user) {
      return NextResponse.json(
        { success: false, authenticated: false, code: 'SESSION_REQUIRED' },
        {
          status: 401,
          headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
        }
      );
    }

    return NextResponse.json(
      {
        success: true,
        authenticated: true,
        user: sanitizeUserForSelfOrAdmin(user),
      },
      {
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
      }
    );
  } catch (error) {
    console.error('API GET /api/auth/me error:', error);
    return NextResponse.json(
      { success: false, authenticated: false },
      { status: 500 }
    );
  }
}
