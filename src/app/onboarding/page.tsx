"use client";
import { ArrowRight, Camera, Clock } from "lucide-react";
import Link from "next/link";
import {
  type ChangeEvent, type FormEvent,
  useEffect, useMemo, useRef, useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { auth, storage } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { clampMinutes, defaultAvailability } from "@/lib/utils";
import type { DailyAvailability } from "@/types";

type Step = "account" | "verify" | "profile";
const STEPS: Step[] = ["account", "verify", "profile"];
const LABELS        = ["Account", "Verify", "Profile"];

async function callApi<T extends object>(
  url: string,
  method: "POST" | "PATCH",
  body: object,
  token: string,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { error?: string };
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json as T;
}

export default function OnboardingPage(): React.ReactElement {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [step,     setStep]     = useState<Step>("account");
  const [username, setUsername] = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [age,      setAge]      = useState(18);
  const [code,     setCode]     = useState("");
  const [photo,    setPhoto]    = useState<File | null>(null);
  const [avail,    setAvail]    = useState<DailyAvailability[]>(defaultAvailability());
  const [status,   setStatus]   = useState<{ text: string; kind: "info" | "error" }>({ text: "", kind: "info" });
  const [busy,     setBusy]     = useState(false);

  const totalMin = useMemo(() => avail.reduce((s, a) => s + a.minutes, 0), [avail]);
  // Ensures the redirect check runs exactly once per mount — no loops
  const redirectChecked = useRef(false);

  useEffect(() => {
    if (authLoading || !user || redirectChecked.current) return;
    redirectChecked.current = true;

    user.getIdToken(true)
      .then(async (token) => {
        const res  = await fetch("/api/user", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const json = (await res.json()) as {
          user?: {
            emailVerified?: boolean;
            interests?: unknown;
            activePlanId?: string | null;
          } | null;
        };
        const p = json.user;

        if (!p)               return; // no doc → stay and complete step 1
        if (!p.emailVerified) return; // mid-verification → stay on verify step
        // Fully verified — skip onboarding entirely
        if (!p.interests)     { router.replace("/interests");  return; }
        router.replace(p.activePlanId ? "/dashboard" : "/skill-pool");
      })
      .catch(() => { /* network error — stay on page */ });
  }, [user, authLoading, router]);

  function msg(text: string, kind: "info" | "error" = "info") {
    setStatus({ text, kind });
  }

  // ── Step 1: Create account ─────────────────────────────────────────────────
  async function handleAccount(e: FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setStatus({ text: "", kind: "info" });

    try {
      let token: string;

      // Try to create a new account
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        token = await cred.user.getIdToken(true);
        await updateProfile(cred.user, { displayName: username });
      } catch (createErr) {
        const createMsg = createErr instanceof Error ? createErr.message : "";

        // Account already exists in Firebase Auth — try signing them in
        // so we can check if their Firestore doc was created
        if (createMsg.includes("email-already-in-use")) {
          let signInToken: string;
          try {
            const cred = await signInWithEmailAndPassword(auth, email, password);
            signInToken = await cred.user.getIdToken(true);
          } catch {
            // Wrong password for existing account
            msg("An account with this email already exists. Please sign in with your password, or use a different email.", "error");
            return;
          }

          // Check if their Firestore doc exists
          const res  = await fetch("/api/user", {
            headers: { Authorization: `Bearer ${signInToken}` },
            cache: "no-store",
          });
          const json = (await res.json()) as {
            user?: { emailVerified?: boolean; interests?: unknown } | null;
          };
          const profile = json.user;

          if (profile?.emailVerified) {
            // Fully set up — send to the right place
            msg("You already have an account. Signing you in…", "info");
            setTimeout(() => {
              if (!profile.interests) { router.push("/interests"); return; }
              router.push("/skill-pool");
            }, 1200);
            return;
          }

          if (profile && !profile.emailVerified) {
            // Has doc but not verified — move to verify step
            msg("Account found. Please verify your email.", "info");
            // Re-send a fresh code
            await callApi("/api/auth/send-code", "POST", { email, username }, signInToken);
            setStep("verify");
            return;
          }

          // Auth account exists but no Firestore doc — create the doc and continue
          token = signInToken;
          if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: username });
          await callApi("/api/user", "POST", { username, email, age, availability: avail }, token);
          await callApi("/api/auth/send-code", "POST", { email, username }, token);
          setStep("verify");
          msg("Check your inbox for the 6-digit code.");
          return;
        }

        if (createMsg.includes("weak-password")) {
          msg("Password must be at least 8 characters.", "error");
          return;
        }

        msg(`Error: ${createMsg}`, "error");
        return;
      }

      // Fresh new account — write doc and send code
      await callApi("/api/user", "POST", { username, email, age, availability: avail }, token);
      await callApi("/api/auth/send-code", "POST", { email, username }, token);
      setStep("verify");
      msg("Check your inbox for the 6-digit code.");

    } finally {
      setBusy(false);
    }
  }

  // ── Step 2: Verify email ───────────────────────────────────────────────────
  async function handleVerify(e: FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setStatus({ text: "", kind: "info" });
    try {
      const cu = auth.currentUser;
      if (!cu) throw new Error("Session expired — please sign in again.");
      const token = await cu.getIdToken(true);
      await callApi("/api/auth/verify-code", "POST", { email, code }, token);
      setStep("profile");
      msg("Email verified! Set your schedule below.");
    } catch (e) {
      msg(`Error: ${e instanceof Error ? e.message : String(e)}`, "error");
    } finally {
      setBusy(false);
    }
  }

  // ── Step 3: Profile photo + availability ──────────────────────────────────
  async function handleProfile(e: FormEvent): Promise<void> {
    e.preventDefault();
    const cu = auth.currentUser;
    if (!cu) { msg("Session expired — please sign in again.", "error"); return; }
    setBusy(true);
    setStatus({ text: "", kind: "info" });
    try {
      const token = await cu.getIdToken(true);
      let photoURL: string | null = null;
      if (photo) {
        const r = ref(storage, `profiles/${cu.uid}/${Date.now()}-${photo.name}`);
        await uploadBytes(r, photo);
        photoURL = await getDownloadURL(r);
        await updateProfile(cu, { photoURL });
      }
      await callApi("/api/user", "PATCH", { photoURL, availability: avail }, token);
      router.push("/interests");
    } catch (e) {
      msg(`Error: ${e instanceof Error ? e.message : String(e)}`, "error");
    } finally {
      setBusy(false);
    }
  }

  function updateDay(day: DailyAvailability["day"], raw: string) {
    setAvail((p) => p.map((s) => s.day === day ? { ...s, minutes: clampMinutes(Number(raw)) } : s));
  }

  const idx = STEPS.indexOf(step);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center auth-bg">
        <p className="animate-pulse text-ink/60">Loading…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 auth-bg">
      {/* Step indicator */}
      <div className="mb-8 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition-all ${
              i < idx ? "bg-fern text-white" : i === idx ? "bg-ember text-white pulse-ember" : "bg-ink/10 text-ink/40"
            }`}>
              {i < idx ? "✓" : i + 1}
            </div>
            <span className={`text-xs font-semibold ${i === idx ? "text-ink" : "text-ink/40"}`}>
              {LABELS[i]}
            </span>
            {i < STEPS.length - 1 && <div className="h-px w-6 bg-ink/10" />}
          </div>
        ))}
      </div>

      <div className="w-full max-w-sm fade-up">
        <div className="rounded-2xl border border-ink/10 bg-white p-8 shadow-soft">

          {/* ── ACCOUNT ── */}
          {step === "account" && (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-ember">Step 1 of 3</p>
              <h1 className="mt-1 text-2xl font-black text-ink">Create your account</h1>
              <form className="mt-6 grid gap-5" onSubmit={(e) => void handleAccount(e)}>
                <Field label="Username" value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required minLength={2} maxLength={32} placeholder="your_name" autoComplete="username" />
                <Field label="Email" type="email" value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required placeholder="you@example.com" autoComplete="email" />
                <Field label="Password" type="password" value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required minLength={8} placeholder="8+ characters" autoComplete="new-password" />
                <Field label="Age" type="number" value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  min={8} max={120} required />
                <Button disabled={busy} className="w-full">
                  {busy ? "Creating account…" : "Continue"}
                  {!busy && <ArrowRight size={16} />}
                </Button>
              </form>
              <p className="mt-5 text-center text-sm text-ink/60">
                Already have an account?{" "}
                <Link href="/login" className="focus-ring font-semibold text-ink underline-offset-4 hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          )}

          {/* ── VERIFY ── */}
          {step === "verify" && (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-ember">Step 2 of 3</p>
              <h1 className="mt-1 text-2xl font-black text-ink">Verify your email</h1>
              <p className="mt-2 text-sm text-ink/60">
                We sent a 6-digit code to <strong>{email}</strong>
              </p>
              <form className="mt-6 grid gap-5" onSubmit={(e) => void handleVerify(e)}>
                <Field label="6-digit code" inputMode="numeric" pattern="[0-9]{6}"
                  maxLength={6} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  required placeholder="123456" autoComplete="one-time-code" />
                <Button disabled={busy} className="w-full">
                  {busy ? "Checking…" : "Verify email"}
                  {!busy && <ArrowRight size={16} />}
                </Button>
              </form>
            </>
          )}

          {/* ── PROFILE ── */}
          {step === "profile" && (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-ember">Step 3 of 3</p>
              <h1 className="mt-1 text-2xl font-black text-ink">Your profile</h1>
              <p className="mt-2 text-sm text-ink/60">Optional photo + minutes per day.</p>
              <form className="mt-6 grid gap-6" onSubmit={(e) => void handleProfile(e)}>
                <div className="grid gap-1.5">
                  <label htmlFor="photo" className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Camera size={18} /> Profile picture
                    <span className="text-ink/40">(optional)</span>
                  </label>
                  <input id="photo" type="file" accept="image/*"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setPhoto(e.target.files?.[0] ?? null)}
                    className="focus-ring rounded-xl border border-ink/10 bg-white p-3 text-sm text-ink" />
                </div>
                <div className="grid gap-2">
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Clock size={18} /> Minutes per day
                  </p>
                  <div className="grid grid-cols-7 gap-1.5">
                    {avail.map((slot) => (
                      <div key={slot.day} className="grid gap-1 text-center">
                        <span className="text-xs font-bold text-ink/50">{slot.day.slice(0, 2)}</span>
                        <input type="number" aria-label={`Minutes on ${slot.day}`}
                          min={0} max={480} value={slot.minutes}
                          onChange={(e) => updateDay(slot.day, e.target.value)}
                          className="focus-ring w-full rounded-lg border border-ink/10 bg-white py-2 text-center text-sm font-bold text-ink" />
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-ink/50">Total: {totalMin} min/week</p>
                </div>
                <Button disabled={busy} className="w-full">
                  {busy ? "Saving…" : "Next: Your Interests"}
                  {!busy && <ArrowRight size={16} />}
                </Button>
              </form>
            </>
          )}

          {status.text && (
            <div role="alert" className={`mt-5 rounded-xl border px-4 py-3 text-sm break-all ${
              status.kind === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-skyglass bg-skyglass/60 text-ink"
            }`}>
              {status.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
