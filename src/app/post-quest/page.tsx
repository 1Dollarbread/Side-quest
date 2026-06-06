"use client";
import { ArrowRight, Clock3, Layers3, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { collection, doc, getDoc, setDoc } from "firebase/firestore";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Shell } from "@/components/ui/Shell";
import { apiClient } from "@/lib/apiClient";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { useProfile } from "@/lib/useProfile";
import { todayIso } from "@/lib/utils";
import type { QuestDay, QuestPlan, SurveyAnswer } from "@/types";

interface PlanRes { days: QuestDay[]; }

export default function PostQuestPage(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, pending } = useProfile();
  const [plan,      setPlan]      = useState<QuestPlan | null>(null);
  const [extraDays, setExtraDays] = useState(7);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  useEffect(() => {
    if (pending) return;
    if (!user)    { router.push("/login");     return; }
    if (!profile) { router.push("/onboarding"); return; }
    if (!profile.activePlanId) { router.push("/skill-pool"); return; }

    getDoc(doc(db, "plans", profile.activePlanId))
      .then((snap) => { if (snap.exists()) setPlan(snap.data() as QuestPlan); })
      .catch(console.error);
  }, [user, pending, profile, router]);

  async function createNext(mode: QuestPlan["mode"], days?: number): Promise<void> {
    if (!profile || !plan) return;
    setLoading(true); setError("");
    try {
      const answers: SurveyAnswer[] = [{ questionId: "context", answer: "User completed previous plan." }];
      const nextLevel: QuestPlan["level"] = mode === "advanced" ? "Advanced" : plan.level;

      const data = await apiClient<PlanRes, {
        skill: string; level: QuestPlan["level"]; availability: typeof profile.availability;
        surveyAnswers: SurveyAnswer[]; mode: QuestPlan["mode"]; extraDays?: number; existingPlan?: QuestDay[];
      }>("/api/groq/plan", "POST", {
        skill: plan.skill, level: nextLevel, availability: profile.availability,
        surveyAnswers: answers, mode, extraDays: days, existingPlan: plan.days,
      });

      const ref = doc(collection(db, "plans"));
      const next: QuestPlan = {
        id: ref.id, userId: profile.uid, skill: plan.skill, level: nextLevel,
        mode, days: data.days, createdAt: todayIso(), completedAt: null,
      };
      await setDoc(ref, next);

      const token = await auth.currentUser?.getIdToken(true);
      if (token) {
        await fetch("/api/user", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ activePlanId: ref.id }),
        });
      }

      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create next plan.");
      setLoading(false);
    }
  }

  function handleMoreTime(e: FormEvent): void { e.preventDefault(); void createNext("adjusted", extraDays); }
  function goToPool(): void { window.localStorage.removeItem("sidequest:selectedQuest"); router.push("/skill-pool"); }

  return (
    <Shell eyebrow="Post-Quest" title="Choose your next move."
      subtitle={plan ? `You finished "${plan.skill}". What happens next is up to you.` : "Deepen, extend, or try something new."}
      showSignOut>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="grid content-start gap-4 rounded-xl border border-ink/10 bg-white p-6 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-ember/10"><Layers3 className="text-ember" size={24} /></div>
          <h2 className="text-xl font-black text-ink">Deepen Knowledge</h2>
          <p className="leading-7 text-ink/65">Generate an advanced plan for the same skill — harder objectives, deeper challenges.</p>
          <Button onClick={() => void createNext("advanced")} disabled={loading} className="mt-auto">
            <ArrowRight size={18} />{loading ? "Generating…" : "Build advanced plan"}
          </Button>
        </section>
        <section className="grid content-start gap-4 rounded-xl border border-ink/10 bg-white p-6 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-fern/10"><Sparkles className="text-fern" size={24} /></div>
          <h2 className="text-xl font-black text-ink">New Quest</h2>
          <p className="leading-7 text-ink/65">Return to the skill pool and start a completely different learning path.</p>
          <Button variant="secondary" onClick={goToPool} disabled={loading} className="mt-auto">Browse skill pool</Button>
        </section>
        <form className="grid content-start gap-4 rounded-xl border border-ink/10 bg-white p-6 shadow-sm" onSubmit={handleMoreTime}>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-moss/10"><Clock3 className="text-moss" size={24} /></div>
          <h2 className="text-xl font-black text-ink">Need More Time</h2>
          <p className="leading-7 text-ink/65">Spread the same goal over more days at a comfortable pace.</p>
          <Field label="Number of days" type="number" min={1} max={30} value={extraDays}
            onChange={(e) => setExtraDays(Number(e.target.value))} />
          <Button disabled={loading} className="mt-auto">{loading ? "Generating…" : "Adjust plan"}</Button>
        </form>
      </div>
    </Shell>
  );
}
