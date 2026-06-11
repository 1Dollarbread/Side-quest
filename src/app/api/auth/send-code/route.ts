import { createHash, randomInt } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireUserId } from "@/lib/serverAuth";

const bodySchema = z.object({
  email:    z.string().email(),
  username: z.string().min(2).max(32),
});

const hashCode = (c: string): string => createHash("sha256").update(c).digest("hex");

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const userId = await requireUserId(req);
    const body   = bodySchema.parse(await req.json());
    const code   = String(randomInt(100_000, 1_000_000));

    await getAdminDb().collection("emailVerificationCodes").doc(userId).set({
      email:     body.email,
      codeHash:  hashCode(code),
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts:  0,
      createdAt: new Date().toISOString(),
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
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not send code" }, { status: 400 });
  }
}
