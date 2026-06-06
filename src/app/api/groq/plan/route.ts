import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { completeJson, normalizePlan, planSchema } from "@/lib/groq";
import { requireUserId } from "@/lib/serverAuth";
import type { DailyAvailability, SurveyAnswer } from "@/types";

const availSlot = z.object({
  day: z.enum(["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]),
  minutes: z.number().int().min(0).max(480),
});

const bodySchema = z.object({
  skill:         z.string().min(2).max(80),
  level:         z.enum(["Beginner","Novice","Intermediate","Advanced"]),
  availability:  z.array(availSlot).length(7),
  surveyAnswers: z.array(z.object({ questionId: z.string(), answer: z.string() })),
  mode:          z.enum(["starter","advanced","adjusted","custom"]),
  extraDays:     z.number().int().min(1).max(30).optional(),
  existingPlan:  z.array(z.object({
    day:              z.number().int(),
    title:            z.string(),
    objective:        z.string(),
    estimatedMinutes: z.number().int(),
    steps:            z.array(z.string()),
    safetyCheck:      z.string(),
    completed:        z.boolean(),
  })).optional(),
});

function fmtAvail(a: DailyAvailability[]): string {
  return a.map((s) => `${s.day}: ${s.minutes} min`).join(", ");
}

function fmtSurvey(sa: SurveyAnswer[]): string {
  return sa.map((a) => `${a.questionId}: ${a.answer}`).join("; ");
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await requireUserId(req);
    const body    = bodySchema.parse(await req.json());
    const numDays = body.mode === "adjusted" ? (body.extraDays ?? 7) : 7;

    const beginner = body.level === "Beginner" || body.level === "Novice";

    const prompt = `
Create a ${numDays}-day learning plan for the skill: "${body.skill}".

User details:
- Level: ${body.level}
- Plan type: ${body.mode}
- Daily time available: ${fmtAvail(body.availability)}
- Survey answers: ${fmtSurvey(body.surveyAnswers)}
${body.existingPlan ? `- Previous plan summary: ${body.existingPlan.map((d) => `Day ${d.day}: ${d.objective}`).join(" | ")}` : ""}

Return this exact JSON shape:
{
  "days": [
    {
      "day": 1,
      "title": "Short title for this day",
      "objective": "One sentence describing what the user achieves today.",
      "estimatedMinutes": 30,
      "steps": [
        "Specific action step 1",
        "Specific action step 2",
        "Specific action step 3"
      ],
      "safetyCheck": "One practical safety reminder for today.",
      "completed": false
    }
  ]
}

Requirements:
- Generate exactly ${numDays} day objects.
- estimatedMinutes must not exceed the user's available minutes for that day of the week.
- steps must be concrete specific actions, not vague advice.
- completed must always be false (the app sets it to true when the user checks off).
${beginner ? "- Keep everything beginner-friendly with no assumed prior knowledge." : "- Build progressively — each day should build on the previous."}
${body.mode === "advanced" ? "- This is an advanced plan — increase depth, complexity, and challenge significantly." : ""}
- No dangerous activities, expensive equipment, medical claims, or legal advice.
- Do not include any text outside the JSON object.
    `.trim();

    const payload = await completeJson(prompt, planSchema);
    return NextResponse.json({ days: normalizePlan(payload) });

  } catch (err) {
    console.error("[/api/groq/plan]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate plan" },
      { status: 400 },
    );
  }
}
