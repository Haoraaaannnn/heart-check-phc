/** @fileoverview Verified heartbeat for currently signed-in doctor sessions. */
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/supabase/authGuard';
import { createAdminClient } from '@/lib/supabase/admin';
import { isDoctorRecord } from '@/lib/doctors/contracts';

const HEADERS = { 'Cache-Control': 'no-store' };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** @param request - Authenticated workstation heartbeat. @returns Whether the signed-in doctor presence was refreshed. */
export async function POST(request: Request) {
  const guard = await requireUser(request);
  if (!guard.authorized) return guard.response;

  try {
    const db = createAdminClient();
    const { data: profile, error: profileError } = await db
      .from('users')
      .select('role')
      .eq('auth_id', guard.user.id)
      .maybeSingle();
    if (profileError) throw new Error('Unable to verify account role.');
    if (!isDoctorRecord(profile) || profile.role !== 'doctor') {
      return NextResponse.json({ success: true, tracked: false }, { headers: HEADERS });
    }

    const { data: claimData, error: claimsError } = await db.auth.getClaims(guard.token);
    const claims: unknown = claimData?.claims;
    if (claimsError || !isDoctorRecord(claims) || claims.sub !== guard.user.id ||
        typeof claims.session_id !== 'string' || !UUID_PATTERN.test(claims.session_id)) {
      return NextResponse.json({ error: 'The active login session could not be verified.' }, { status: 401, headers: HEADERS });
    }

    const { error: upsertError } = await db.from('doctor_presence').upsert({
      auth_id: guard.user.id,
      session_id: claims.session_id,
      last_seen_at: new Date().toISOString(),
    }, { onConflict: 'auth_id,session_id' });
    if (upsertError) throw new Error('Unable to refresh doctor availability.');
    const staleBefore = new Date(Date.now() - 86_400_000).toISOString();
    const { error: cleanupError } = await db.from('doctor_presence').delete().lt('last_seen_at', staleBefore);
    if (cleanupError) throw new Error('Unable to clean expired doctor availability.');
    return NextResponse.json({ success: true, tracked: true }, { headers: HEADERS });
  } catch {
    return NextResponse.json({ error: 'Doctor availability could not be refreshed.' }, { status: 503, headers: HEADERS });
  }
}
