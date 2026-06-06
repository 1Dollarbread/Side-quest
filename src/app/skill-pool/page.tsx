"use client";
import { Lightbulb, RefreshCcw, Send, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { QuestCard } from "@/components/ui/QuestCard";
import { Shell } from "@/components/ui/Shell";
import { apiClient } from "@/lib/apiClient";
import { useAuth } from "@/lib/auth-context";
import { useProfile } from "@/lib/useProfile";
import type { StarterQuest, UserInterests } from "@/types";

interface QuestPoolRes  { quests: StarterQuest[]; }
interface CustomIdeaRes { quest:  StarterQuest;   }

export default function SkillPoolPage(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, pending, error: profileError } = useProfile();

  const [quests,        setQuests]        = useState<StarterQuest[]>([]);
  const [poolLoading,   setPoolLoading]   = useState(false);
  const [poolError,     setPoolError]     = useState("");
  const [showCustom,    setShowCustom]    = useState(false);
  const [customIdea,    setCustomIdea]    = useState("");
  const [customLoading, setCustomLoading] = useState(false);
  const [customError,   setCustomError]   = useState("");

  useEffect(() => {
    if (pending) return;
    if (!user)              { router.push("/login");     return; }
    if (!profile)           { router.push("/onboarding"); return; }
    if (!profile.emailVerified) { router.push("/onboarding"); return; }
    if (!profile.interests) { router.push("/interests");  return; }
    void fetchPool(profile.age, profile.interests);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, pending, profile]);

  async function fetchPool(age: number, interests: UserInterests): Promise<void> {
    setPoolLoading(true); setPoolError("");
    try {
      const data = await apiClient<QuestPoolRes, { age: number; interests: UserInterests }>(
        "/api/groq/starter-quests", "POST", { age, interests }
      );
      setQuests(data.quests);
    } catch (e) {
      setPoolError(e instanceof Error ? e.message : "Could not load quests.");
    } finally { setPoolLoading(false); }
  }

  function pickQuest(quest: StarterQuest): void {
    window.localStorage.setItem("sidequest:selectedQuest", JSON.stringify(quest));
    router.push("/survey");
  }

  async function submitCustomIdea(): Promise<void> {
    if (!customIdea.trim() || !profile) return;
    setCustomLoading(true); setCustomError("");
    try {
      const data = await apiClient<CustomIdeaRes, { idea: string; age: number }>(
        "/api/groq/starter-quests", "POST",
        { idea: customIdea, age: profile.age } as { idea: string; age: number }
      );
      setQuests((prev) => [data.quest, ...prev]);
      setShowCustom(false); setCustomIdea("");
    } catch (e) {
      setCustomError(e instanceof Error ? e.message : "Could not generate that quest.");
    } finally { setCustomLoading(false); }
  }

  if (pending) {
    return (
      <Shell eyebrow="Quest Pool" title="Loading…" showSignOut>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 animate-pulse rounded-xl border border-ink/5 bg-white/60" />
          ))}
        </div>
      </Shell>
    );
  }

  if (profileError) {
    return (
      <Shell eyebrow="Quest Pool" title="Something went wrong" showSignOut>
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{profileError}</p>
      </Shell>
    );
  }

  return (
    <Shell eyebrow="Quest Pool" title="Pick your quest."
      subtitle="These are matched to your interests and age. Don't see anything you like? Suggest your own idea below."
      showSignOut>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={poolLoading}
          onClick={() => profile?.interests && void fetchPool(profile.age, profile.interests)}>
          <RefreshCcw size={18} /> {poolLoading ? "Refreshing…" : "Refresh pool"}
        </Button>
        <Button variant="ghost" onClick={() => setShowCustom((v) => !v)}>
          <Lightbulb size={18} /> {showCustom ? "Cancel" : "Suggest my own idea"}
        </Button>
        {poolError && <p role="alert" className="text-sm text-red-600">{poolError}</p>}
      </div>

      {showCustom && (
        <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm fade-up">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-black text-ink">What do you want to learn?</h2>
            <button onClick={() => setShowCustom(false)} className="focus-ring rounded text-ink/40 hover:text-ink"><X size={20} /></button>
          </div>
          <p className="mb-4 text-sm text-ink/60">Type your own quest idea and Groq will shape it into a card you can pick from the pool.</p>
          <div className="flex gap-3">
            <input type="text" value={customIdea} onChange={(e) => setCustomIdea(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void submitCustomIdea(); }}}
              placeholder="e.g. learn to juggle, start a vegetable garden, build a simple website…"
              maxLength={120}
              className="focus-ring flex-1 rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink shadow-sm placeholder:text-ink/30" />
            <Button onClick={() => void submitCustomIdea()} disabled={customLoading || !customIdea.trim()}>
              <Send size={18} />{customLoading ? "Generating…" : "Add"}
            </Button>
          </div>
          {customError && <p role="alert" className="mt-3 text-sm text-red-600">{customError}</p>}
        </div>
      )}

      {poolLoading && quests.length === 0 && (
        <div className="flex items-center gap-3 rounded-xl bg-white p-5 text-ink/70 shadow-sm">
          <Sparkles className="animate-spin text-ember" size={20} /> Generating quests…
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {quests.map((q) => <QuestCard key={q.id} quest={q} onPick={pickQuest} />)}
      </div>
    </Shell>
  );
}
