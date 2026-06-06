"use client";
import { Compass, KeyRound, LogIn, Mail } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useAuth } from "@/lib/auth-context";
import type { SideQuestUser } from "@/types";

function friendlyError(msg: string): string {
  if (
    msg.includes("invalid-credential") ||
    msg.includes("wrong-password") ||
    msg.includes("user-not-found") ||
    msg.includes("INVALID_LOGIN_CREDENTIALS")
  ) return "Incorrect email or password.";
  if (msg.includes("too-many-requests")) return "Too many attempts — wait a moment and try again.";
  if (msg.includes("user-disabled"))     return "This account has been disabled.";
  return "Sign in failed. Please try again.";
}

async function fetchProfile(token: string): Promise<SideQuestUser | null> {
  const res  = await fetch("/api/user", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const json = (await res.json()) as { user?: SideQuestUser; error?: string };
  return json.user ?? null;
}

export default function LoginPage(): React.ReactElement {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  // If a user is already signed in AND fully set up, skip the login form.
  // We do NOT redirect mid-onboarding users here — that causes the loop.
  // Instead we let handleSubmit do smart routing after checking the profile.
  useEffect(() => {
    if (authLoading || !user) return;
    // Only auto-redirect if we can confirm they have a complete profile
    user.getIdToken(true)
      .then((token) => fetchProfile(token))
      .then((profile) => {
        if (!profile)                return; // no doc → stay on login
        if (!profile.emailVerified)  return; // mid-onboarding → stay on login
        if (!profile.interests)      { router.replace("/interests");  return; }
        router.replace(profile.activePlanId ? "/dashboard" : "/skill-pool");
      })
      .catch(() => { /* network error — stay on login */ });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const cred    = await signInWithEmailAndPassword(auth, email, password);
      const token   = await cred.user.getIdToken(true);
      const profile = await fetchProfile(token);

      if (!profile) {
        // Auth account exists but Firestore doc was never created (failed signup).
        // Send them to onboarding to complete setup.
        router.push("/onboarding");
        return;
      }

      if (!profile.emailVerified) { router.push("/onboarding"); return; }
      if (!profile.interests)     { router.push("/interests");  return; }
      router.push(profile.activePlanId ? "/dashboard" : "/skill-pool");

    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : ""));
    } finally {
      setLoading(false);
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center auth-bg">
        <p className="animate-pulse text-ink/60">Loading…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12 auth-bg">
      <Link href="/" className="focus-ring mb-10 inline-flex items-center gap-3 rounded-lg text-xl font-black text-ink">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-white">
          <Compass size={24} />
        </span>
        SideQuest
      </Link>

      <div className="w-full max-w-sm fade-up">
        <div className="rounded-2xl border border-ink/10 bg-white p-8 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-widest text-ember">Welcome back</p>
          <h1 className="mt-1 text-2xl font-black text-ink">Sign in to your quest</h1>
          <p className="mt-2 text-sm text-ink/60">Continue your streak right where you left off.</p>

          <form className="mt-6 grid gap-5" onSubmit={(e) => void handleSubmit(e)}>
            <Field label="Email" icon={<Mail size={18} />} type="email"
              value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com" required autoComplete="email" />
            <Field label="Password" icon={<KeyRound size={18} />} type="password"
              value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••" required autoComplete="current-password" />

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <Button disabled={loading} className="w-full">
              <LogIn size={18} />{loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 border-t border-ink/10 pt-5 text-center text-sm text-ink/60">
            No account?{" "}
            <Link href="/onboarding" className="focus-ring font-semibold text-ink underline-offset-4 hover:underline">
              Start your first quest →
            </Link>
          </p>
        </div>

        <div className="mt-4 flex justify-center gap-1.5">
          {["bg-ember","bg-fern","bg-moss","bg-skyglass"].map((c) => (
            <div key={c} className={`h-1 w-8 rounded-full opacity-60 ${c}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
