import "server-only";
import Groq from "groq-sdk";
import { z } from "zod";
import type { QuestDay, StarterQuest, SurveyQuestion } from "@/types";

// ── Valid categories ──────────────────────────────────────────────────────────

const VALID_CATEGORIES = [
  "Physical", "Technical", "Creative", "Culinary", "Social", "Practical",
] as const;

type Category = typeof VALID_CATEGORIES[number];

/**
 * Groq sometimes returns "Physical|Practical" when the prompt lists
 * options with pipes. This sanitiser takes the first valid token.
 */
function sanitiseCategory(raw: string): Category {
  // Try exact match first
  if (VALID_CATEGORIES.includes(raw as Category)) return raw as Category;
  // Split on pipe/comma/slash and take the first recognised token
  const tokens = raw.split(/[|,/\s]+/);
  for (const t of tokens) {
    const trimmed = t.trim();
    if (VALID_CATEGORIES.includes(trimmed as Category)) return trimmed as Category;
  }
  // Fallback
  return "Practical";
}

// ── Schemas ───────────────────────────────────────────────────────────────────

// Use z.string() for category, then sanitise manually — avoids hard Zod rejections
const rawQuestShape = z.object({
  id:          z.string().min(1),
  title:       z.string().min(2),
  category:    z.string(),          // sanitised after parsing
  description: z.string().min(10),
  safetyNote:  z.string().min(8),
  whyMatch:    z.string().min(8),
});

const rawPlanDayShape = z.object({
  day:              z.number().int().min(1),
  title:            z.string().min(2),
  objective:        z.string().min(8),
  estimatedMinutes: z.number().int().min(5).max(480),
  steps:            z.array(z.string().min(3)).min(2).max(8),
  safetyCheck:      z.string().min(8),
  completed:        z.boolean(),
});

export const starterQuestSchema = z.object({
  quests: z.array(rawQuestShape).min(5).max(8),
});

export const surveySchema = z.object({
  questions: z.array(z.object({
    id:       z.string().min(1),
    question: z.string().min(8),
    options:  z.array(z.string().min(1)).min(3).max(5),
  })).length(3),
});

export const planSchema = z.object({
  days: z.array(rawPlanDayShape).min(1).max(30),
});

export const singleQuestSchema = z.object({
  quest: rawQuestShape,
});

// ── Groq client singleton ─────────────────────────────────────────────────────

let _client: Groq | null = null;
function getClient(): Groq {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("Missing GROQ_API_KEY environment variable.");
  return (_client ??= new Groq({ apiKey: key }));
}

// ── Core JSON completion (with one automatic retry) ───────────────────────────

async function callGroq(prompt: string): Promise<string> {
  const res = await getClient().chat.completions.create({
    model:           "llama-3.3-70b-versatile",
    temperature:     0.35,
    max_tokens:      2048,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are SideQuest, a practical learning-plan designer. " +
          "Return ONLY valid JSON — no markdown fences, no extra commentary. " +
          "Follow the exact field names and value constraints given in the prompt. " +
          "Be safe, realistic, and encouraging. Avoid dangerous, medical, or legal advice.",
      },
      { role: "user", content: prompt },
    ],
  });
  const content = res.choices[0]?.message.content;
  if (!content) throw new Error("Groq returned an empty response.");
  return content;
}

export async function completeJson<T>(
  prompt: string,
  schema: z.ZodSchema<T>,
): Promise<T> {
  let lastError: Error = new Error("Unknown error");

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await callGroq(prompt);

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error("Groq returned malformed JSON.");
      }

      const result = schema.safeParse(parsed);
      if (!result.success) {
        throw new Error(
          `Groq response failed validation: ${JSON.stringify(result.error.issues)}`,
        );
      }
      return result.data;
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      if (attempt === 1) {
        console.warn(`[groq] Attempt ${attempt} failed, retrying… ${lastError.message}`);
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }

  throw lastError;
}

// ── Types ─────────────────────────────────────────────────────────────────────

export type StarterQuestPayload = z.infer<typeof starterQuestSchema>;
export type SurveyPayload       = z.infer<typeof surveySchema>;
export type PlanPayload         = z.infer<typeof planSchema>;
export type SingleQuestPayload  = z.infer<typeof singleQuestSchema>;

// ── Normalizers (sanitise category here, after parsing) ───────────────────────

export function normalizeQuests(p: StarterQuestPayload): StarterQuest[] {
  return p.quests.map((q) => ({
    ...q,
    category: sanitiseCategory(q.category),
  }));
}

export function normalizeSingleQuest(p: SingleQuestPayload): StarterQuest {
  return { ...p.quest, category: sanitiseCategory(p.quest.category) };
}

export function normalizeSurvey(p: SurveyPayload): SurveyQuestion[] {
  return p.questions;
}

export function normalizePlan(p: PlanPayload): QuestDay[] {
  return p.days.map((d, i) => ({
    ...d,
    day:       i + 1,
    completed: false,
  }));
}
