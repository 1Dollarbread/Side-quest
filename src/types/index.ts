export interface DailyAvailability {
  day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
  minutes: number;
}

export interface UserInterests {
  hobbies: string[];          // e.g. ["gaming", "cooking"]
  goals: string;              // free text
  physicalComfort: "low" | "medium" | "high";
  indoorOutdoor: "indoor" | "outdoor" | "both";
  budgetLevel: "free" | "low" | "medium";
}

export interface SideQuestUser {
  uid: string;
  username: string;
  email: string;
  age: number;
  photoURL: string | null;
  emailVerified: boolean;
  availability: DailyAvailability[];
  interests: UserInterests | null;
  streakCount: number;
  lastCompleted: string | null;
  activePlanId: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface StarterQuest {
  id: string;
  title: string;
  category: "Physical" | "Technical" | "Creative" | "Culinary" | "Social" | "Practical";
  description: string;
  safetyNote: string;
  whyMatch: string;   // why this matches the user's interests
}

export interface SurveyQuestion {
  id: string;
  question: string;
  options: string[];
}

export interface SurveyAnswer {
  questionId: string;
  answer: string;
}

export interface QuestDay {
  day: number;
  title: string;
  objective: string;
  estimatedMinutes: number;
  steps: string[];
  safetyCheck: string;
  completed: boolean;
}

export interface QuestPlan {
  id: string;
  userId: string;
  skill: string;
  level: "Beginner" | "Novice" | "Intermediate" | "Advanced";
  mode: "starter" | "advanced" | "adjusted" | "custom";
  days: QuestDay[];
  createdAt: string;
  completedAt: string | null;
}

export interface ApiErrorResponse {
  error: string;
}
