import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireUserId } from "@/lib/serverAuth";

const bodySchema = z.object({
  email: z.string().email(),
  code:  z.string().regex(/^\d{6}$/),
});

const hashCode = (c: string): string => createHash("sha256").update(c).digest("hex");

interface CodeDoc {
  email:     string;
  codeHash:  string;
  expiresAt: number;
  attempts:  number;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const userId = await requireUserId(req);
    const body   = bodySchema.parse(await req.json());
    const db     = getAdminDb();
    const ref    = db.collection("emailVerificationCodes").doc(userId);
    const snap   = await ref.get();

    if (!snap.exists) return NextResponse.json({ error: "No verification code found. Please request a new one." }, { status: 404 });

    const data = snap.data() as CodeDoc;

    if (data.attempts >= 5) return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 429 });
    if (data.email !== body.email || data.expiresAt < Date.now())
      return NextResponse.json({ error: "Code expired. Please request a new one." }, { status: 400 });
    if (data.codeHash !== hashCode(body.code)) {
      await ref.update({ attempts: data.attempts + 1 });
      return NextResponse.json({ error: "Incorrect code — try again." }, { status: 400 });
    }

    // Mark user as verified using Admin SDK (bypasses client rules — correct)
    await db.collection("users").doc(userId).set({ emailVerified: true, updatedAt: new Date().toISOString() }, { merge: true });
    await ref.delete();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not verify code" }, { status: 400 });
  }
}
