import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireUserId } from "@/lib/serverAuth";
import {
  generateVerificationCode,
  hashCode,
  VERIFICATION_CODE_TTL_MS,
  MAX_REQUESTS_PER_EMAIL_PER_HOUR,
} from "@/lib/emailVerification";

const bodySchema = z.object({
  email:    z.string().email(),
  username: z.string().min(2).max(32),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const userId = await requireUserId(req);
    const body   = bodySchema.parse(await req.json());
    const emailNormalized = body.email.toLowerCase();
    const db   = getAdminDb();

    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const requestLogs = await db
      .collection("emailVerificationLogs")
      .where("email", "==", emailNormalized)
      .where("timestamp", ">", oneHourAgo)
      .get();

    if (requestLogs.size >= MAX_REQUESTS_PER_EMAIL_PER_HOUR) {
      console.warn(`[AUTH] Rate limit exceeded for email: ${emailNormalized}`);
      return NextResponse.json(
        { error: "Too many requests. Try again in an hour." },
        { status: 429 }
      );
    }

    const code = generateVerificationCode();
    const now = new Date().toISOString();

    await db.collection("emailVerificationCodes").doc(userId).set({
      email:        emailNormalized,
      codeHash:     hashCode(code),
      expiresAt:    Date.now() + VERIFICATION_CODE_TTL_MS,
      attempts:     0,
      createdAt:    now,
      lastRequested: now,
    });

    await db.collection("emailVerificationLogs").add({
      userId,
      email:     emailNormalized,
      username:  body.username,
      timestamp: Date.now(),
      action:    "code_sent",
    });

    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error("Missing RESEND_API_KEY");

    await new Resend(key).emails.send({
      from:    process.env.RESEND_FROM_EMAIL ?? "SideQuest <noreply@cloudpickle.win>",
      to:      body.email,
      subject: "Your SideQuest verification code",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:32px">
        <h1 style="font-size:24px;font-weight:900;color:#17201A">Welcome to SideQuest, ${body.username}! 🎯</h1>
        <p style="color:#17201A99">Your 6-digit verification code:</p>
        <p style="font-size:40px;font-weight:900;letter-spacing:10px;color:#D97B44">${code}</p>
        <p style="color:#17201A99;font-size:13px">Expires in 10 minutes. If you didn't request this, ignore it.</p>
      </div>`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[AUTH] Send code error:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not send code" }, { status: 400 });
  }
}
