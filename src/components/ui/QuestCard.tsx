import { ShieldCheck, Sparkles, Zap } from "lucide-react";
import type { StarterQuest } from "@/types";
import { Button } from "./Button";

interface Props { quest: StarterQuest; onPick: (q: StarterQuest) => void; }

const catColors: Record<StarterQuest["category"], string> = {
  Physical:  "text-ember bg-ember/10",
  Technical: "text-blue-600 bg-blue-50",
  Creative:  "text-purple-600 bg-purple-50",
  Culinary:  "text-orange-600 bg-orange-50",
  Social:    "text-fern bg-fern/10",
  Practical: "text-moss bg-moss/10",
};

export function QuestCard({ quest, onPick }: Props): React.ReactElement {
  return (
    <article className="grid content-start gap-4 rounded-xl border border-ink/10 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${catColors[quest.category]}`}>
            {quest.category}
          </span>
          <h2 className="mt-2 text-xl font-black text-ink">{quest.title}</h2>
        </div>
        <Zap className="mt-1 shrink-0 text-ember" size={20} aria-hidden="true" />
      </div>
      <p className="text-sm leading-6 text-ink/70">{quest.description}</p>
      {quest.whyMatch && (
        <p className="flex items-start gap-2 rounded-xl bg-fern/5 p-3 text-sm text-fern">
          <Sparkles className="mt-0.5 shrink-0" size={15} aria-hidden="true" />
          {quest.whyMatch}
        </p>
      )}
      <p className="flex items-start gap-2 rounded-xl bg-skyglass/60 p-3 text-sm text-ink/70">
        <ShieldCheck className="mt-0.5 shrink-0 text-moss" size={15} aria-hidden="true" />
        {quest.safetyNote}
      </p>
      <Button onClick={() => onPick(quest)} className="w-full">Choose this Quest</Button>
    </article>
  );
}
