import { createHmac, randomInt } from "crypto";

const HMAC_SECRET = process.env.HMAC_SECRET || "default-insecure-secret";

export function generateVerificationCode(): string {
  return String(randomInt(100_000, 1_000_000));
}

export function hashCode(code: string): string {
  return createHmac("sha256", HMAC_SECRET).update(code).digest("hex");
}

export const VERIFICATION_CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_VERIFICATION_ATTEMPTS = 5;
export const MAX_REQUESTS_PER_EMAIL_PER_HOUR = 5;
