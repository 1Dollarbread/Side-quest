import type { DailyAvailability, QuestPlan } from "@/types";

export const WEEK_DAYS: DailyAvailability["day"][] = [
  "Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday",
];

export const defaultAvailability = (): DailyAvailability[] =>
  WEEK_DAYS.map((day) => ({ day, minutes: 30 }));

export const cn = (...cls: Array<string | false | null | undefined>): string =>
  cls.filter(Boolean).join(" ");

export const clampMinutes = (v: number): number =>
  Number.isFinite(v) ? Math.min(Math.max(Math.round(v), 0), 480) : 0;

export const todayIso = (): string => new Date().toISOString();

export const isSameLocalDay = (a: string | null, b: string | null): boolean =>
  !!a && !!b && new Date(a).toDateString() === new Date(b).toDateString();

export const planIsComplete = (plan: QuestPlan | null): boolean =>
  !!plan && plan.days.length > 0 && plan.days.every((d) => d.completed);
