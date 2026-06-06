"use client";
import { Wand2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { Button } from "@/components/ui/Button";
import { Shell } from "@/components/ui/Shell";
import { apiClient } from "@/lib/apiClient";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { useProfile } from "@/lib/useProfile";
import { todayIso } from "@/lib/utils";
import type { QuestDay, QuestPlan, StarterQuest, SurveyAnswer, SurveyQuestion } from "@/types";

interface SurveyRes { questions: SurveyQuestion[]; }
interface PlanRes   { days: QuestDay[]; }

export default function SurveyPage(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, pending } = useProfile();

  const [quest,     setQuest]     = useState<StarterQuest | null>(null);
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]);
  const [answers,   setAnswers]   = useState<Record<string, string>>({});
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState("");

  useEffect(() => {
    if (pending) return;
    if (!user)    { router.push("/login");      return; }
    if (!profile) { router.push("/onboarding"); return; }

    const raw = window.localStorage.getItem("sidequest:selectedQuest");
    if (!raw) { router.push("/skill-pool"); return; }
    const parsed = JSON.parse(raw) as StarterQuest;
    setQuest(parsed);

    setLoading(true);
    setError("");
    apiClient<SurveyRes, { skill: string }>("/api/groq/survey", "POST", { skill: parsed.title })
      .then((data) => { setQuestions(data.questions); })
      .catch((e: unknown) => { setError(e instanceof Error ? e.message : "Could not generate the survey."); })
      .finally(() => { setLoading(false); });
  }, [user, pending, profile, router]);

  function setAnswer(qId: string, val: string): void {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  }

  function inferLevel(): QuestPlan["level"] {
    const idxs = questions.map((q) => q.options.findIndex((o) => o === answers[q.id]));
    const avg  = idxs.reduce((s, v) => s + Math.max(v, 0), 0) / Math.max(idxs.length, 1);
    return avg >= 3 ? "Advanced" : avg >= 2 ? "Intermediate" : avg >= 1 ? "Novice" : "Beginner";
  }

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!profile || !quest || !user) return;
    setLoading(true); setError("");
    try {
      const surveyAnswers: SurveyAnswer[] = questions.map((q) => ({
        questionId: q.id, answer: answers[q.id] ?? "",
      }));
      const level = inferLevel();

      const data = await apiClient<PlanRes, {
        skill: string; level: QuestPlan["level"]; availability: typeof profile.availability;
        surveyAnswers: SurveyAnswer[]; mode: QuestPlan["mode"];
      }>("/api/groq/plan", "POST", {
        skill: quest.title, level, availability: profile.availability,
        surveyAnswers, mode: "starter",
      });

      // Single atomic write with userId — satisfies plan Firestore rules
      const planRef = doc(collection(db, "plans"));
      const newPlan: QuestPlan = {
        id: planRef.id, userId: profile.uid, skill: quest.title, level,
        mode: "starter", days: data.days, createdAt: todayIso(), completedAt: null,
      };
      await setDoc(planRef, newPlan);

      // Update activePlanId via Admin API (not client Firestore write to users/)
      const token = await auth.currentUser?.getIdToken(true);
      if (token) {
        await fetch("/api/user", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ activePlanId: planRef.id }),
        });
      }

      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate your plan.");
      setLoading(false);
    }
  }

  const allAnswered = questions.length === 3 && questions.every((q) => Boolean(answers[q.id]));

  return (
    <Shell eyebrow="Skill Calibration"
      title={quest ? `How well do you know ${quest.title}?` : "Calibrate your skill."}
      subtitle="Three quick questions help us pick the right starting point — no wrong answers."
      showSignOut>
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading && questions.length === 0 && (
        <p className="animate-pulse rounded-xl bg-white p-5 text-ink/70 shadow-sm">
          Writing your calibration quiz…
        </p>
      )}
      <form className="grid max-w-2xl gap-4" onSubmit={(e) => void handleSubmit(e)}>
        {questions.map((q, qi) => (
          <fieldset key={q.id} className="grid gap-3 rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
            <legend className="flex items-center gap-2 text-lg font-black text-ink">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ember text-xs font-black text-white">
                {qi + 1}
              </span>
              {q.question}
            </legend>
            <div className="grid gap-2">
              {q.options.map((opt) => (
                <label key={opt}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-ink/10 p-3 text-sm text-ink transition hover:bg-skyglass/60 has-[:checked]:border-ember has-[:checked]:bg-ember/5">
                  <input type="radio" name={q.id} value={opt}
                    checked={answers[q.id] === opt} onChange={() => setAnswer(q.id, opt)}
                    required className="accent-ember" />
                  {opt}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {questions.length === 3 && (
          <Button disabled={!allAnswered || loading} className="w-full sm:w-auto">
            <Wand2 size={18} />
            {loading ? "Generating your plan…" : "Generate my 7-day plan"}
          </Button>
        )}
      </form>
    </Shell>
  );
}
