import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { completeJson, normalizeSurvey, surveySchema } from "@/lib/groq";
import { requireUserId } from "@/lib/serverAuth";

const bodySchema = z.object({ skill: z.string().min(2).max(80) });

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await requireUserId(req);
    const { skill } = bodySchema.parse(await req.json());

    const prompt = `
Create exactly 3 multiple-choice questions to calibrate a user's experience with "${skill}".

Return this exact JSON shape:
{
  "questions": [
    {
      "id": "q1",
      "question": "Full question text here?",
      "options": [
        "Option for complete beginner",
        "Option for someone with a little experience",
        "Option for someone practiced",
        "Option for an expert"
      ]
    }
  ]
}

Rules:
- Exactly 3 questions, each with exactly 4 options.
- Options go from least experience (index 0) to most experience (index 3).
- Tone is encouraging — no shame for low experience.
- Questions must be specific to "${skill}", not generic.
- Do not include any text outside the JSON object.
    `.trim();

    const payload = await completeJson(prompt, surveySchema);
    return NextResponse.json({ questions: normalizeSurvey(payload) });

  } catch (err) {
    console.error("[/api/groq/survey]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate survey" },
      { status: 400 },
    );
  }
}
