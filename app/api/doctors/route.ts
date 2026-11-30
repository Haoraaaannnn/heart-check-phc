/** @fileoverview Shared physician directory with administrator management and scoped nurse editing. */
import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireUser } from '@/lib/supabase/authGuard';
import { createAdminClient } from '@/lib/supabase/admin';
import { syncDoctorAccounts } from '@/lib/doctors/syncAccounts';
import { isDoctorRecord, parseDoctorDirectory } from '@/lib/doctors/contracts';
import { editableDoctorStations } from '@/lib/doctors/access';

const READ_ROLES = new Set(['superadmin', 'admin', 'nurse', 'staff', 'doctor', 'registration']);
const HEADERS = { 'Cache-Control': 'no-store' };

/** @param request - Workstation request. @returns Verified clinical identity and scoped editing capabilities. */
async function authorize(request: Request) {
  const guard = await requireUser(request);
  if (!guard.authorized) return { ok: false, response: guard.response } as const;
  const db = createAdminClient();
  const profile = await db.from('users').select('id,role').eq('auth_id', guard.user.id).maybeSingle();
  const user: unknown = profile.data;
  if (profile.error || !isDoctorRecord(user) || typeof user.role !== 'string' || !READ_ROLES.has(user.role) ||
      !(typeof user.id === 'string' || typeof user.id === 'number')) {
    return { ok: false, response: NextResponse.json({ error: 'Clinical authorization required.' }, { status: 403, headers: HEADERS }) } as const;
  }
  const stations = await db.from('cubicle').select('id,cubicleNum,category,room,subcategory,doctorId').order('category').order('room').order('cubicleNum');
  const cubicles: unknown = stations.data;
  if (stations.error || !Array.isArray(cubicles) || !cubicles.every(isDoctorRecord)) throw new Error('Station read failed.');
  const admin = ['superadmin', 'admin'].includes(user.role);
  const editableIds = await editableDoctorStations({ db, userId: user.id, role: user.role, cubicles });
  return { ok: true, db, role: user.role, authId: guard.user.id, admin, cubicles, editableIds } as const;
}

/** @param request - Directory read. @returns Physicians, doctor account names, and server-verified editing controls. */
export async function GET(request: Request) {
  try {
    const access = await authorize(request);
    if (!access.ok) return access.response;
    if (access.admin || access.role === 'nurse' || access.role === 'doctor' || access.role === 'registration' || access.role === 'staff') {
      await syncDoctorAccounts({ db: access.db, ...(access.role === 'doctor' ? { authId: access.authId } : {}) });
    }
    const onlineSince = new Date(Date.now() - 120_000).toISOString();
    const [doctorsRes, userCubiclesRes, doctorUsersRes, presenceRes] = await Promise.all([
      access.db.from('doctors').select('id,full_name,specialty,active,auth_id').order('full_name'),
      access.db.from('user_cubicles').select('cubicle_id, user_id, users(id, username)'),
      access.db.from('users').select('id, username, auth_id').eq('role', 'doctor'),
      access.db.from('doctor_presence').select('auth_id').gt('last_seen_at', onlineSince),
    ]);
    const doctorRows: unknown = doctorsRes.data;
    if (doctorsRes.error || !Array.isArray(doctorRows) || !doctorRows.every(isDoctorRecord)) throw new Error('Directory read failed.');
    const onlineAuthIds = new Set((presenceRes.error ? [] : presenceRes.data ?? []).map(row => row.auth_id));

    const userByAuth = new Map<string, { userId: number; username: string }>();
    for (const u of (doctorUsersRes.data ?? []) as Array<Record<string, unknown>>) {
      if (typeof u.auth_id === 'string' && typeof u.id === 'number' && typeof u.username === 'string') {
        userByAuth.set(u.auth_id, { userId: u.id, username: u.username });
      }
    }

    // Only present physicians backed by real authenticated doctor accounts
    const verifiedDoctorRows = doctorRows
      .filter(doc => typeof doc.auth_id === 'string' && userByAuth.has(doc.auth_id))
      .map(doc => {
        const u = userByAuth.get(doc.auth_id as string);
        return {
          ...doc,
          online: typeof doc.auth_id === 'string' && onlineAuthIds.has(doc.auth_id),
          userId: u?.userId ?? null,
          username: u?.username ?? null,
        };
      });

    const cubicleOccupancy: Record<number, { userId: number; username: string }> = {};
    for (const item of (userCubiclesRes.data ?? []) as Array<Record<string, unknown>>) {
      const userObj = item.users as { id?: number; username?: string } | null;
      if (typeof item.cubicle_id === 'number' && userObj?.username && typeof userObj.id === 'number') {
        cubicleOccupancy[item.cubicle_id] = { userId: userObj.id, username: userObj.username };
      }
    }
    const enrichedCubicles = access.cubicles.map(station => ({
      ...station,
      occupiedBy: typeof station.id === 'number' ? cubicleOccupancy[station.id] ?? null : null,
    }));

    const linkedIds = new Set(enrichedCubicles.filter((station: Record<string, unknown>) => typeof station.id === 'number' && access.editableIds.includes(station.id as number)).map((station: Record<string, unknown>) => station.doctorId));
    const editableDoctorIds = verifiedDoctorRows.flatMap(doctor => {
      const docId = 'id' in doctor && typeof doctor.id === 'string' ? doctor.id : null;
      return docId && (access.admin || linkedIds.has(docId)) ? [docId] : [];
    });
    return NextResponse.json(parseDoctorDirectory({ doctors: verifiedDoctorRows, cubicles: enrichedCubicles,
      canManageDirectory: access.admin, editableCubicleIds: access.editableIds, editableDoctorIds }), { headers: HEADERS });
  } catch {
    return NextResponse.json({ error: 'Unable to load doctor accounts and assignments. Please retry.' }, { status: 503, headers: HEADERS });
  }
}

/** @param value - External identifier. @returns Whether it is a physician UUID. */
function isDoctorId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** @param body - Form input. @returns Whitelisted profile fields or null for malformed input. */
function doctorFields(body: Record<string, unknown>) {
  if (typeof body.full_name !== 'string' || !body.full_name.trim() || body.full_name.trim().length > 150 ||
      !(body.specialty == null || (typeof body.specialty === 'string' && body.specialty.length <= 150)) ||
      typeof body.active !== 'boolean') return null;
  return { full_name: body.full_name.trim(), specialty: typeof body.specialty === 'string' ? body.specialty.trim() || null : null, active: body.active };
}

/** @param options - Whitelisted profile action. @returns Acknowledgement of the exact physician write. */
async function saveDoctor(options: { db: SupabaseClient; body: Record<string, unknown> }): Promise<boolean> {
  const { db, body } = options;
  if (body.action === 'active') {
    if (!isDoctorId(body.id) || typeof body.active !== 'boolean') return false;
    const { data, error } = await db.from('doctors').update({ active: body.active }).eq('id', body.id).select('id').maybeSingle();
    return !error && isDoctorRecord(data) && data.id === body.id;
  }
  if (body.action === 'create') {
    // Physician profiles must correspond to real user accounts created in Superadmin
    return false;
  }
  const fields = doctorFields(body);
  if (!fields || (body.action === 'update' && !isDoctorId(body.id))) return false;
  const query = db.from('doctors').update(fields).eq('id', body.id);
  const { data, error } = await query.select('id').maybeSingle();
  return !error && isDoctorRecord(data) && isDoctorId(data.id);
}

/** @param options - Scoped station assignment. @returns Acknowledged, concurrency-protected station change. */
async function assignDoctor(options: { db: SupabaseClient; body: Record<string, unknown> }): Promise<{ ok: boolean; error?: string }> {
  const { db, body } = options;
  if (typeof body.cubicleId !== 'number' || !Number.isSafeInteger(body.cubicleId) || body.cubicleId < 1 ||
      !(body.doctorId === null || isDoctorId(body.doctorId))) {
    return { ok: false, error: 'Invalid cubicle or physician identifier.' };
  }

  const { data: currentCubicle } = await db.from('cubicle').select('id, doctorId').eq('id', body.cubicleId).maybeSingle();
  if ('expectedDoctorId' in body && (currentCubicle?.doctorId ?? null) !== (body.expectedDoctorId ?? null)) {
    return { ok: false, error: 'This cubicle assignment was updated by another user. Refresh and retry.' };
  }

  if (body.doctorId !== null) {
    const doctor = await db.from('doctors').select('id, auth_id, full_name').eq('id', body.doctorId).maybeSingle();
    if (doctor.error || !doctor.data) return { ok: false, error: 'Physician not found.' };
    if (typeof doctor.data.auth_id !== 'string') {
      return { ok: false, error: 'Only signed-in doctor accounts can be assigned.' };
    }
    const onlineAfter = new Date(Date.now() - 120_000).toISOString();
    const { data: presence, error: presenceError } = await db.from('doctor_presence')
      .select('auth_id').eq('auth_id', doctor.data.auth_id).gt('last_seen_at', onlineAfter).limit(1).maybeSingle();
    if (presenceError || !presence) {
      return { ok: false, error: 'This doctor is signed out. Only signed-in doctors can be assigned.' };
    }

    let doctorUserId: number | null = null;
    if (doctor.data.auth_id) {
      const { data: docUser } = await db.from('users').select('id, role').eq('auth_id', doctor.data.auth_id).maybeSingle();
      if (!docUser || String(docUser.role ?? '').toLowerCase().trim() !== 'doctor') {
        return { ok: false, error: 'Only registered doctor accounts can be assigned to a cubicle.' };
      }
      if (typeof docUser.id === 'number') doctorUserId = docUser.id;
    }

    // Detach physician from all other cubicles to ensure 1 doctor = 1 station invariant
    await db.from('cubicle').update({ doctorId: null }).eq('doctorId', body.doctorId).neq('id', body.cubicleId);

    // Keep user_cubicles reserved for nurse/staff desk claims so doctors never lock out nurses
    if (doctorUserId) {
      await db.from('user_cubicles').delete().eq('user_id', doctorUserId);
    }
  }

  const query = db.from('cubicle').update({ doctorId: body.doctorId }).eq('id', body.cubicleId);
  const { data, error } = await query.select('id,doctorId').maybeSingle();
  const saved = !error && isDoctorRecord(data) && data.id === body.cubicleId && data.doctorId === body.doctorId;
  return saved ? { ok: true } : { ok: false, error: 'Cubicle assignment could not be saved. Please retry.' };
}

/** @param options - Manual physician row. @returns Acknowledged deletion; account-linked physicians must be deactivated. */
async function deleteDoctor(options: { db: SupabaseClient; body: Record<string, unknown> }): Promise<boolean> {
  const { db, body } = options;
  if (!isDoctorId(body.id)) return false;
  const doctor = await db.from('doctors').select('id,auth_id').eq('id', body.id).maybeSingle();
  if (doctor.error || !isDoctorRecord(doctor.data) || doctor.data.auth_id != null) return false;
  const detached = await db.from('cubicle').update({ doctorId: null }).eq('doctorId', body.id);
  if (detached.error) return false;
  const { data, error } = await db.from('doctors').delete().eq('id', body.id).is('auth_id', null).select('id').maybeSingle();
  return !error && isDoctorRecord(data) && data.id === body.id;
}

/** @param request - Clinical form action. @returns Success only for an authorized, persisted action. */
export async function POST(request: Request) {
  try {
    const access = await authorize(request);
    if (!access.ok) return access.response;
    const body: unknown = await request.json();
    if (!isDoctorRecord(body) || !['create', 'update', 'active', 'assign', 'delete'].includes(String(body.action))) {
      return NextResponse.json({ error: 'Invalid doctor action.' }, { status: 400, headers: HEADERS });
    }
    const inScope = body.action === 'assign' ? access.editableIds.includes(Number(body.cubicleId))
      : access.cubicles.some(station => typeof station.id === 'number' && access.editableIds.includes(station.id) && station.doctorId === body.id);
    if (!access.admin && (access.role !== 'nurse' || ['create', 'delete'].includes(String(body.action)) || !inScope)) {
      return NextResponse.json({ error: 'You can edit doctors and assignments for your assigned Doctors Stations only.' }, { status: 403, headers: HEADERS });
    }
    const options = { db: access.db, body };
    let saved: { ok: boolean; error?: string };
    if (body.action === 'assign') {
      saved = await assignDoctor(options);
    } else if (body.action === 'delete') {
      const ok = await deleteDoctor(options);
      saved = {
        ok,
        error: ok
          ? undefined
          : 'This doctor could not be deleted. Account-linked doctors must be deactivated instead.',
      };
    } else {
      const ok = await saveDoctor(options);
      saved = {
        ok,
        error: ok ? undefined : 'The doctor details could not be saved. Refresh and retry.',
      };
    }

    if (!saved.ok) {
      return NextResponse.json(
        { error: saved.error || 'The doctor or assignment was not saved. Refresh and retry.' },
        { status: 409, headers: HEADERS }
      );
    }
    return NextResponse.json({ success: true }, { headers: HEADERS });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown doctor action failure';
    console.error('[DOCTORS POST ERROR]:', message);
    return NextResponse.json({ error: 'Unable to save doctor details. Please retry.' }, { status: 503, headers: HEADERS });
  }
}
