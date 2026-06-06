import { NextResponse } from "next/server";

// Safe env check — only reports PRESENT/MISSING, never leaks values
export async function GET(): Promise<NextResponse> {
  const checks = {
    NEXT_PUBLIC_FIREBASE_API_KEY:            !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:        !!process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:         !!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:     !!process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: !!process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID:             !!process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    FIREBASE_PROJECT_ID:                     !!process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL:                   !!process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY:                    !!process.env.FIREBASE_PRIVATE_KEY,
    GROQ_API_KEY:                            !!process.env.GROQ_API_KEY,
    RESEND_API_KEY:                          !!process.env.RESEND_API_KEY,
  };

  const missing = Object.entries(checks)
    .filter(([, present]) => !present)
    .map(([key]) => key);

  // Try to init admin SDK to verify it actually works
  let adminSdkOk = false;
  let adminSdkError = "";
  try {
    const { getAdminDb } = await import("@/lib/firebaseAdmin");
    await getAdminDb().collection("_health").limit(1).get();
    adminSdkOk = true;
  } catch (err) {
    adminSdkError = err instanceof Error ? err.message : String(err);
  }

  return NextResponse.json({
    envVars:      checks,
    missing,
    allPresent:   missing.length === 0,
    adminSdkOk,
    adminSdkError: adminSdkOk ? null : adminSdkError,
    message: missing.length === 0 && adminSdkOk
      ? "✅ All env vars present and Admin SDK connected."
      : `❌ Issues found. Missing: [${missing.join(", ")}]. Admin SDK: ${adminSdkOk ? "OK" : adminSdkError}`,
  });
}
