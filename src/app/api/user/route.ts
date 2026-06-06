import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireUserId } from "@/lib/serverAuth";

// ── Schemas ────────────────────────────────────────────────────────────────

const availSlot = z.object({
  day: z.enum(["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]),
  minutes: z.number().int().min(0).max(480),
});

const interestsSchema = z.object({
  hobbies:         z.array(z.string()),
  goals:           z.string(),
  physicalComfort: z.enum(["low","medium","high"]),
  indoorOutdoor:   z.enum(["indoor","outdoor","both"]),
  budgetLevel:     z.enum(["free","low","medium"]),
});

const createSchema = z.object({
  username:     z.string().min(2).max(32),
  email:        z.string().email(),
  age:          z.number().int().min(8).max(120),
  availability: z.array(availSlot).length(7),
});

const updateSchema = z.object({
  photoURL:      z.string().url().nullable().optional(),
  availability:  z.array(availSlot).length(7).optional(),
  interests:     interestsSchema.optional(),
  activePlanId:  z.string().optional(),
  emailVerified: z.boolean().optional(),
  streakCount:   z.number().int().min(0).optional(),
  lastCompleted: z.string().nullable().optional(),
}).strict();

// ── Helpers ────────────────────────────────────────────────────────────────

function err(message: string, status: number): NextResponse {
  console.error(`[/api/user] ${status}: ${message}`);
  return NextResponse.json({ error: message }, { status });
}

async function getUid(req: NextRequest): Promise<string> {
  return requireUserId(req);
}

// ── GET — fetch the current user's profile (Admin SDK, bypasses rules) ─────

export async function GET(req: NextRequest): Promise<NextResponse> {
  let uid: string;
  try { uid = await getUid(req); }
  catch (e) { return err(`Auth failed: ${e instanceof Error ? e.message : String(e)}`, 401); }

  try {
    const snap = await getAdminDb().collection("users").doc(uid).get();
    if (!snap.exists) return NextResponse.json({ user: null });
    return NextResponse.json({ user: snap.data() });
  } catch (e) {
    return err(`Firestore read failed: ${e instanceof Error ? e.message : String(e)}`, 500);
  }
}

// ── POST — create user doc ─────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse> {
  let uid: string;
  try { uid = await getUid(req); }
  catch (e) { return err(`Auth failed: ${e instanceof Error ? e.message : String(e)}`, 401); }

  let body: z.infer<typeof createSchema>;
  try { body = createSchema.parse(await req.json()); }
  catch (e) { return err(`Bad request: ${e instanceof Error ? e.message : String(e)}`, 400); }

  try {
    const ref = getAdminDb().collection("users").doc(uid);
    const existing = await ref.get();
    if (existing.exists) return NextResponse.json({ ok: true, existing: true });

    const now = new Date().toISOString();
    await ref.set({
      uid,
      username:      body.username,
      email:         body.email,
      age:           body.age,
      photoURL:      null,
      emailVerified: false,
      availability:  body.availability,
      interests:     null,
      streakCount:   0,
      lastCompleted: null,
      activePlanId:  null,
      createdAt:     now,
      updatedAt:     now,
    });
    console.log(`[/api/user] Created uid=${uid}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return err(`Firestore write failed: ${e instanceof Error ? e.message : String(e)}`, 500);
  }
}

// ── PATCH — update user doc ────────────────────────────────────────────────

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  let uid: string;
  try { uid = await getUid(req); }
  catch (e) { return err(`Auth failed: ${e instanceof Error ? e.message : String(e)}`, 401); }

  let body: z.infer<typeof updateSchema>;
  try { body = updateSchema.parse(await req.json()); }
  catch (e) { return err(`Bad request: ${e instanceof Error ? e.message : String(e)}`, 400); }

  if (Object.keys(body).length === 0) return err("No fields to update", 400);

  try {
    await getAdminDb().collection("users").doc(uid).set(
      { ...body, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    console.log(`[/api/user] Updated uid=${uid}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return err(`Firestore update failed: ${e instanceof Error ? e.message : String(e)}`, 500);
  }
}
