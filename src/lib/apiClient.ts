"use client";
import { auth } from "@/lib/firebase";

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export async function apiClient<TRes extends object, TBody extends object>(
  path: string,
  method: Method,
  body: TBody
): Promise<TRes> {
  const currentUser = auth.currentUser;
  // force=true refreshes the token if it's about to expire
  const token = currentUser ? await currentUser.getIdToken(true) : null;

  const res = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  let payload: TRes | { error: string };
  try {
    payload = (await res.json()) as TRes | { error: string };
  } catch {
    throw new Error(`Server error (${res.status})`);
  }

  if (!res.ok) {
    throw new Error("error" in payload ? payload.error : `Request failed (${res.status})`);
  }
  return payload as TRes;
}
