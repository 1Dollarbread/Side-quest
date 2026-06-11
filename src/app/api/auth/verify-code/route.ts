import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireUserId } from "@/lib/serverAuth";
import { hashCode, MAX_VERIFICATION_ATTEMPTS } from "@/lib/emailVerification";

const bodySchema = z.object({
  email: z.string().email(),
  code:  z.string().regex(/^\d{6}$/),
});

interface CodeDoc {
  email:     string;
  codeHash:  string;
  expiresAt: number;
  attempts:  number;
  createdAt: string;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const userId = await requireUserId(req);
    const body   = bodySchema.parse(await req.json());
    const emailNormalized = body.email.toLowerCase();
    const db     = getAdminDb();
    const ref    = db.collection("emailVerificationCodes").doc(userId);
    const snap   = await ref.get();

    if (!snap.exists) {
      console.warn(`[AUTH] Verification attempt with no code found for userId: ${userId}`);
      return NextResponse.json({ error: "No verification code found. Please request a new one." }, { status: 404 });
    }

    const data = snap.data() as CodeDoc;

    if (data.attempts >= MAX_VERIFICATION_ATTEMPTS) {
      return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 429 });
    }

    if (data.email !== emailNormalized) {
      console.warn(`[AUTH] Email mismatch for userId: ${userId} (${emailNormalized} vs ${data.email})`);
      return NextResponse.json(
        { error: "Email mismatch. Please request a new code." },
        { status: 400 }
      );
    }

    if (data.expiresAt < Date.now()) {
      return NextResponse.json({ error: "Code expired. Please request a new one." }, { status: 400 });
    }

    if (data.codeHash !== hashCode(body.code)) {
      const newAttempts = data.attempts + 1;
      await ref.update({ attempts: newAttempts });
      console.info(`[AUTH] Failed verification attempt for email: ${emailNormalized} (attempt ${newAttempts}/${MAX_VERIFICATION_ATTEMPTS})`);
      await db.collection("emailVerificationLogs").add({
        userId,
        email:     emailNormalized,
        timestamp: Date.now(),
        action:    "code_attempt_failed",
        attempts:  newAttempts,
      });
      return NextResponse.json({ error: "Incorrect code — try again." }, { status: 400 });
    }

    console.info(`[AUTH] Email verified successfully for: ${emailNormalized}`);
    await db.collection("emailVerificationLogs").add({
      userId,
      email:     emailNormalized,
      timestamp: Date.now(),
      action:    "code_verified",
      attempts:  data.attempts + 1,
    });

    // Mark user as verified using Admin SDK (bypasses client rules — correct)
    await db.collection("users").doc(userId).set({ emailVerified: true, updatedAt: new Date().toISOString() }, { merge: true });
    await ref.delete();

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[AUTH] Verify code error:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not verify code" }, { status: 400 });
  }
}
