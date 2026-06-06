"use client";
import { Calendar, CheckCircle2, Flame, RotateCcw, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Button } from "@/components/ui/Button";
import { Shell } from "@/components/ui/Shell";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { useProfile } from "@/lib/useProfile";
import { isSameLocalDay, planIsComplete, todayIso } from "@/lib/utils";
import type { QuestDay, QuestPlan } from "@/types";

export default function DashboardPage(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const { profile: rawProfile, pending, error: profileError } = useProfile();

  // Local copy so we can optimistically update streak without refetching
  const [profile,  setProfile]  = useState(rawProfile);
  const [plan,     setPlan]     = useState<QuestPlan | null>(null);
  const [planLoad, setPlanLoad] = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [flash,    setFlash]    = useState<{text:string;kind:"ok"|"err"}|null>(null);

  // Sync local profile when hook resolves
  useEffect(() => { setProfile(rawProfile); }, [rawProfile]);

  useEffect(() => {
    if (pending) return;
    if (!user)                    { router.push("/login");      return; }
    if (!rawProfile)              { router.push("/onboarding"); return; }
    if (!rawProfile.emailVerified){ router.push("/onboarding"); return; }
    if (!rawProfile.interests)    { router.push("/interests");  return; }

    if (!rawProfile.activePlanId) { setPlanLoad(false); return; }

    getDoc(doc(db, "plans", rawProfile.activePlanId))
      .then((snap) => { if (snap.exists()) setPlan(snap.data() as QuestPlan); })
      .catch(console.error)
      .finally(() => setPlanLoad(false));
  }, [user, pending, rawProfile, router]);

  const activeDay = useMemo(() => plan?.days.find((d) => !d.completed) ?? null, [plan]);
  const doneCount = useMemo(() => plan?.days.filter((d) => d.completed).length ?? 0, [plan]);
  const pct       = plan ? Math.round((doneCount / plan.days.length) * 100) : 0;

  async function checkOff(day: QuestDay): Promise<void> {
    if (!profile || !plan) return;
    setSaving(true); setFlash(null);
    try {
      const updatedDays = plan.days.map((d) => d.day === day.day ? { ...d, completed: true } : d);
      const allDone     = updatedDays.every((d) => d.completed);
      const updatedPlan: QuestPlan = { ...plan, days: updatedDays, completedAt: allDone ? todayIso() : plan.completedAt };

      const newStreak = isSameLocalDay(profile.lastCompleted, todayIso()) ? profile.streakCount : profile.streakCount + 1;
      const now       = todayIso();

      // Plan write goes to Firestore directly (plan rules allow it)
      await setDoc(doc(db, "plans", plan.id), updatedPlan, { merge: true });

      // Streak update goes through Admin API (no client write to users/)
      const token = await auth.currentUser?.getIdToken(true);
      if (token) {
        await fetch("/api/user", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ streakCount: newStreak, lastCompleted: now }),
        });
      }

      setPlan(updatedPlan);
      setProfile((prev) => prev ? { ...prev, streakCount: newStreak, lastCompleted: now } : prev);

      if (planIsComplete(updatedPlan)) { router.push("/post-quest"); return; }
      setFlash({ text: "Quest checked off. Keep the momentum! 🔥", kind: "ok" });
    } catch (e) {
      setFlash({ text: e instanceof Error ? e.message : "Could not save progress.", kind: "err" });
    } finally { setSaving(false); }
  }

  if (pending || planLoad) {
    return (
      <Shell eyebrow="Dashboard" title="Loading your quest…" showSignOut>
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="h-80 animate-pulse rounded-xl border border-ink/5 bg-white/60" />
          <div className="grid gap-4">
            <div className="h-36 animate-pulse rounded-xl border border-ink/5 bg-white/60" />
            <div className="h-36 animate-pulse rounded-xl border border-ink/5 bg-white/60" />
          </div>
        </div>
      </Shell>
    );
  }

  if (profileError) {
    return (
      <Shell eyebrow="Dashboard" title="Something went wrong" showSignOut>
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{profileError}</p>
      </Shell>
    );
  }

  return (
    <Shell eyebrow="Dashboard"
      title={plan ? `Quest: ${plan.skill}` : "Your quest awaits."}
      subtitle={plan ? `${pct}% complete — keep the streak alive.` : "You don't have an active plan yet."}
      showSignOut>

      {!plan && (
        <div className="grid max-w-md gap-4 rounded-xl bg-white p-6 shadow-sm">
          <p className="text-ink/70">No active plan. Pick a skill and get your first 7-day quest.</p>
          <Link href="/skill-pool" className="focus-ring inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-moss">
            <Sparkles size={18} /> Pick a quest
          </Link>
        </div>
      )}

      {plan && profile && (
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <section className="rounded-xl border border-ink/10 bg-white p-6 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-fern">{plan.skill} · {plan.level}</p>
                <h2 className="mt-2 text-3xl font-black text-ink">{activeDay ? activeDay.title : "🎉 Week complete!"}</h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-32 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-ember transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-sm font-bold text-ink">{pct}%</span>
              </div>
            </div>

            {activeDay ? (
              <div className="mt-6 grid gap-5">
                <div className="rounded-xl bg-parchment p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-ember">Day {activeDay.day} · Objective</p>
                  <p className="mt-2 text-lg font-bold leading-8 text-ink">{activeDay.objective}</p>
                  <p className="mt-1 text-sm text-ink/50">~{activeDay.estimatedMinutes} min</p>
                </div>
                <ol className="grid gap-3">
                  {activeDay.steps.map((step, i) => (
                    <li key={i} className="flex gap-3 rounded-xl bg-skyglass/50 p-3.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ember text-xs font-black text-white">{i + 1}</span>
                      <span className="text-sm leading-6 text-ink/80">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="rounded-xl border border-skyglass bg-skyglass/40 p-3 text-sm text-ink/70">🛡 {activeDay.safetyCheck}</p>
                {flash && (
                  <p role={flash.kind === "err" ? "alert" : "status"}
                    className={`rounded-xl border p-3 text-sm font-semibold ${flash.kind === "ok" ? "border-fern/20 bg-fern/10 text-fern" : "border-red-200 bg-red-50 text-red-700"}`}>
                    {flash.text}
                  </p>
                )}
                <Button onClick={() => void checkOff(activeDay)} disabled={saving} className="w-full sm:w-auto">
                  <CheckCircle2 size={18} />{saving ? "Saving…" : "Check off today's quest"}
                </Button>
              </div>
            ) : (
              <div className="mt-6 grid gap-4">
                <p className="text-ink/70">You crushed the whole week. Choose your next move.</p>
                <Link href="/post-quest" className="focus-ring inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-moss">
                  <Trophy size={18} /> What&apos;s next?
                </Link>
              </div>
            )}
          </section>

          <aside className="grid gap-4 self-start">
            <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ember"><Flame size={16} /> Streak</p>
              <p className="mt-3 text-5xl font-black text-ink">{profile.streakCount}</p>
              <p className="mt-1 text-sm text-ink/50">completed quest days</p>
            </div>
            <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-fern"><Calendar size={16} /> Week map</p>
              <ol className="grid gap-2">
                {plan.days.map((d) => (
                  <li key={d.day} className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                    d.completed ? "bg-fern/10 text-fern" : d === activeDay ? "bg-ember/10 font-semibold text-ember" : "bg-parchment text-ink/50"
                  }`}>
                    <span>Day {d.day}</span>
                    <span className="font-bold">{d.completed ? "✓" : `${d.estimatedMinutes} min`}</span>
                  </li>
                ))}
              </ol>
            </div>
            <Link href="/skill-pool" className="focus-ring flex items-center justify-between rounded-xl border border-ink/10 bg-white p-4 text-sm font-semibold text-ink shadow-sm hover:bg-skyglass">
              <span className="flex items-center gap-2"><RotateCcw size={16} /> Switch quest</span>
              <span className="text-ink/40">→</span>
            </Link>
          </aside>
        </div>
      )}
    </Shell>
  );
}
