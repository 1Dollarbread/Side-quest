"use client";
import { ArrowRight, Heart, Lightbulb, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Shell } from "@/components/ui/Shell";
import { auth } from "@/lib/firebase";
import { useProfile } from "@/lib/useProfile";
import type { UserInterests } from "@/types";

const HOBBIES = [
  "Gaming","Music","Cooking","Reading","Fitness","Drawing / Art",
  "Photography","Gardening","Tech / Coding","DIY / Crafts",
  "Movies / TV","Sports","Writing","Travelling","Fashion","None yet",
];

async function patchUser(body: object, token: string): Promise<void> {
  const res = await fetch("/api/user", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { error?: string };
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
}

export default function InterestsPage(): React.ReactElement {
  const router = useRouter();
  const { profile, pending, error: profileError } = useProfile();

  const [hobbies,  setHobbies]  = useState<string[]>([]);
  const [goals,    setGoals]    = useState("");
  const [physical, setPhysical] = useState<UserInterests["physicalComfort"]>("medium");
  const [location, setLocation] = useState<UserInterests["indoorOutdoor"]>("both");
  const [budget,   setBudget]   = useState<UserInterests["budgetLevel"]>("free");
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState("");

  // Pre-fill once when profile loads. Ref prevents running again after save.
  const prefilled = useRef(false);

  // Guard: run redirect check exactly once after profile resolves
  const redirectChecked = useRef(false);

  useEffect(() => {
    if (pending) return;
    if (redirectChecked.current) return;
    redirectChecked.current = true;

    // Not signed in or no Firestore doc → back to start
    if (!profile) { router.replace("/onboarding"); return; }
    // Email not verified yet → finish onboarding
    if (!profile.emailVerified) { router.replace("/onboarding"); return; }
    // Already has interests AND a plan → go to dashboard
    if (profile.interests && profile.activePlanId) { router.replace("/dashboard"); return; }
    // Has interests but no plan → go to skill pool
    if (profile.interests && !profile.activePlanId) { router.replace("/skill-pool"); return; }
    // No interests → stay here (correct page)
  }, [pending, profile, router]);

  // Pre-fill form if editing existing interests
  useEffect(() => {
    if (pending || prefilled.current || !profile?.interests) return;
    prefilled.current = true;
    setHobbies(profile.interests.hobbies);
    setGoals(profile.interests.goals);
    setPhysical(profile.interests.physicalComfort);
    setLocation(profile.interests.indoorOutdoor);
    setBudget(profile.interests.budgetLevel);
  }, [pending, profile]);

  function toggleHobby(h: string) {
    setHobbies((prev) =>
      prev.includes(h) ? prev.filter((x) => x !== h) : prev.length < 6 ? [...prev, h] : prev
    );
  }

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (hobbies.length === 0) { setError("Please pick at least one interest."); return; }
    const cu = auth.currentUser;
    if (!cu) { setError("Session expired. Please sign in again."); return; }
    setSaving(true); setError("");
    try {
      const token = await cu.getIdToken(true);
      const interests: UserInterests = {
        hobbies, goals,
        physicalComfort: physical,
        indoorOutdoor:   location,
        budgetLevel:     budget,
      };
      await patchUser({ interests }, token);
      router.push("/skill-pool");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your interests.");
    } finally { setSaving(false); }
  }

  if (pending) {
    return (
      <Shell eyebrow="Your Interests" title="Loading…" showSignOut>
        <div className="h-64 animate-pulse rounded-xl bg-white/60" />
      </Shell>
    );
  }

  if (profileError) {
    return (
      <Shell eyebrow="Your Interests" title="Something went wrong" showSignOut>
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{profileError}</p>
      </Shell>
    );
  }

  const chip    = "rounded-full border px-3 py-1.5 text-sm font-semibold transition cursor-pointer select-none";
  const chipOn  = "border-ember bg-ember/10 text-ember";
  const chipOff = "border-ink/10 bg-white text-ink hover:border-ember/40";

  function RadioGroup(
    label: string,
    opts: { value: string; label: string }[],
    cur: string,
    set: (v: string) => void,
  ): React.ReactElement {
    return (
      <div className="grid gap-2">
        <p className="text-sm font-semibold text-ink">{label}</p>
        <div className="flex flex-wrap gap-2">
          {opts.map((o) => (
            <button key={o.value} type="button" onClick={() => set(o.value)}
              className={`${chip} ${cur === o.value ? chipOn : chipOff}`}>{o.label}</button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <Shell
      eyebrow="Before we begin"
      title="What are you into?"
      subtitle="SideQuest uses this to build a quest pool that matches your life — not just generic suggestions."
      showSignOut
    >
      <form className="grid max-w-2xl gap-8" onSubmit={(e) => void handleSubmit(e)}>

        <section className="grid gap-3 rounded-xl border border-ink/10 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Heart className="text-ember" size={20} />
            <h2 className="text-lg font-black text-ink">Pick your interests</h2>
            <span className="ml-auto text-xs text-ink/50">{hobbies.length}/6 selected</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {HOBBIES.map((h) => (
              <button key={h} type="button" onClick={() => toggleHobby(h)}
                className={`${chip} ${hobbies.includes(h) ? chipOn : chipOff}`}>{h}</button>
            ))}
          </div>
        </section>

        <section className="grid gap-3 rounded-xl border border-ink/10 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Lightbulb className="text-fern" size={20} />
            <h2 className="text-lg font-black text-ink">What is your goal?</h2>
          </div>
          <p className="text-sm text-ink/60">In a sentence — what do you want to get out of SideQuest?</p>
          <textarea value={goals} onChange={(e) => setGoals(e.target.value)}
            placeholder="e.g. I want to pick up something creative I can do at home after work…"
            rows={3} maxLength={300}
            className="focus-ring w-full resize-none rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink shadow-sm placeholder:text-ink/30" />
        </section>

        <section className="grid gap-5 rounded-xl border border-ink/10 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink">
            <Sun className="text-moss" size={20} /> A few quick preferences
          </h2>
          {RadioGroup("Physical comfort level", [
            { value: "low",    label: "Low — calm activities" },
            { value: "medium", label: "Medium — some movement" },
            { value: "high",   label: "High — love active challenges" },
          ], physical, (v) => setPhysical(v as UserInterests["physicalComfort"]))}
          {RadioGroup("Where do you prefer to learn?", [
            { value: "indoor",  label: "🏠 Indoors" },
            { value: "outdoor", label: "🌳 Outdoors" },
            { value: "both",    label: "Both" },
          ], location, (v) => setLocation(v as UserInterests["indoorOutdoor"]))}
          {RadioGroup("Budget", [
            { value: "free",   label: "💚 Free only" },
            { value: "low",    label: "💛 Under $20" },
            { value: "medium", label: "🧡 Up to $50" },
          ], budget, (v) => setBudget(v as UserInterests["budgetLevel"]))}
        </section>

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        <Button disabled={saving} className="w-full sm:w-auto">
          {saving ? "Saving…" : "Show my quest pool"}{!saving && <ArrowRight size={18} />}
        </Button>
      </form>
    </Shell>
  );
}
