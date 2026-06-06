import "server-only";
import type { NextRequest } from "next/server";
import { getAdminAuth } from "@/lib/firebaseAdmin";

export async function requireUserId(req: NextRequest): Promise<string> {
  const header = req.headers.get("authorization") ?? "";
  const token  = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new Error("Unauthorized: missing token");
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return decoded.uid;
  } catch {
    throw new Error("Unauthorized: invalid or expired token");
  }
}
