"use client";
import { ArrowRight, LogIn, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "@/components/ui/Shell";
import { useAuth } from "@/lib/auth-context";
import type { SideQuestUser } from "@/types";

export default function HomePage(): React.ReactElement {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Smart redirect — checks profile state, same logic as login page
  useEffect(() => {
    if (loading || !user) return;
    user.getIdToken(true)
      .then((token) =>
        fetch("/api/user", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
          .then((r) => r.json() as Promise<{ user?: SideQuestUser | null }>)
          .then((json) => {
            const p = json.user;
            if (!p)               return; // no profile → stay on landing
            if (!p.emailVerified) return; // mid-onboarding → stay
            if (!p.interests)     { router.replace("/interests");  return; }
            router.replace(p.activePlanId ? "/dashboard" : "/skill-pool");
          })
      )
      .catch(() => { /* stay */ });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  if (loading) {
    return (
      <Shell title="Loading…">
        <p className="animate-pulse text-ink/60">Just a moment…</p>
      </Shell>
    );
  }

  return (
    <Shell
      eyebrow="Learn by doing"
      title="SideQuest turns spare time into a seven-day skill adventure."
      subtitle="Tell us what you love, pick from an AI-matched quest pool, pass a quick calibration quiz, and get a personalised 7-day plan built around your real schedule."
    >
      <div className="flex flex-wrap gap-3">
        <Link href="/onboarding"
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-moss">
          Start your quest <ArrowRight size={18} />
        </Link>
        <Link href="/login"
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-ink ring-1 ring-ink/10 transition hover:bg-skyglass">
          <LogIn size={18} /> Sign in
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Matched to you", desc: "Tell SideQuest your hobbies, goals, and budget. The quest pool is generated to actually fit your life." },
          { label: "AI-calibrated plans", desc: "A 3-question quiz gauges your level, then Groq builds a 7-day plan scaled to your daily time budget." },
          { label: "Streak momentum", desc: "Check off daily tasks, watch your streak grow. Finish the week and choose to deepen, extend, or explore something new." },
        ].map((f) => (
          <div key={f.label} className="rounded-xl border border-ink/10 bg-white p-6 shadow-sm transition hover:shadow-soft">
            <Sparkles className="text-ember" size={22} />
            <h2 className="mt-4 text-lg font-black text-ink">{f.label}</h2>
            <p className="mt-2 leading-7 text-ink/65">{f.desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-ink/10 bg-white/60 p-6">
        <p className="mb-3 text-sm font-bold uppercase tracking-widest text-fern">Already have an account?</p>
        <Link href="/login"
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-moss">
          <Trophy size={18} /> Open dashboard
        </Link>
      </div>
    </Shell>
  );
}
