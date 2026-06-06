import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  completeJson,
  normalizeQuests,
  normalizeSingleQuest,
  singleQuestSchema,
  starterQuestSchema,
} from "@/lib/groq";
import { requireUserId } from "@/lib/serverAuth";
import type { UserInterests } from "@/types";

const bodySchema = z.union([
  z.object({
    age:       z.number().int().min(8).max(120),
    interests: z.object({
      hobbies:         z.array(z.string()),
      goals:           z.string(),
      physicalComfort: z.enum(["low", "medium", "high"]),
      indoorOutdoor:   z.enum(["indoor", "outdoor", "both"]),
      budgetLevel:     z.enum(["free", "low", "medium"]),
    }),
  }),
  z.object({
    idea: z.string().min(3).max(120),
    age:  z.number().int().min(8).max(120),
  }),
]);

function describeInterests(i: UserInterests): string {
  return [
    `Hobbies: ${i.hobbies.join(", ") || "not specified"}`,
    `Goals: ${i.goals || "not specified"}`,
    `Physical comfort: ${i.physicalComfort}`,
    `Setting preference: ${i.indoorOutdoor}`,
    `Budget: ${i.budgetLevel === "free" ? "free only" : i.budgetLevel === "low" ? "under $20" : "up to $50"}`,
  ].join(". ");
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await requireUserId(req);
    const body = bodySchema.parse(await req.json());

    // ── Single custom idea ────────────────────────────────────────────────────
    if ("idea" in body) {
      const prompt = `
A user aged ${body.age} wants to learn: "${body.idea}".
Create one SideQuest quest card for this idea.

Return this exact JSON shape:
{
  "quest": {
    "id": "short-kebab-id",
    "title": "Quest title (3-5 words)",
    "category": "Physical",
    "description": "2-3 sentence practical description of what the user will do.",
    "safetyNote": "One practical safety reminder.",
    "whyMatch": "One sentence explaining why this fits their idea."
  }
}

For the category field, pick EXACTLY ONE word from this list:
Physical, Technical, Creative, Culinary, Social, Practical

Do not combine categories. Do not use pipe characters. Pick only one.
      `.trim();

      const payload = await completeJson(prompt, singleQuestSchema);
      return NextResponse.json({ quest: normalizeSingleQuest(payload) });
    }

    // ── Interest-matched pool ─────────────────────────────────────────────────
    const prompt = `
Generate exactly 6 starter learning quests for a user aged ${body.age}.

User profile:
${describeInterests(body.interests)}

Return this exact JSON shape:
{
  "quests": [
    {
      "id": "short-kebab-id",
      "title": "Quest title (3-5 words)",
      "category": "Physical",
      "description": "2-3 sentence practical description.",
      "safetyNote": "One practical safety reminder.",
      "whyMatch": "One sentence explaining why this fits the user's interests or goals."
    }
  ]
}

Rules:
- Generate exactly 6 quests.
- For the category field, pick EXACTLY ONE word from this list:
  Physical, Technical, Creative, Culinary, Social, Practical
- Do NOT combine categories. Do NOT use pipe characters or slashes. Pick only one word.
- Use a variety of categories across the 6 quests — do not repeat the same category more than twice.
- Each quest must match at least one of the user's hobbies or goals.
- All quests must be achievable at home with no special equipment or permits.
    `.trim();

    const payload = await completeJson(prompt, starterQuestSchema);
    return NextResponse.json({ quests: normalizeQuests(payload) });

  } catch (err) {
    console.error("[/api/groq/starter-quests]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate quests" },
      { status: 400 },
    );
  }
}
