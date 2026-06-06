# SideQuest V3

Gamified AI learning quests — Next.js 15, Firebase, Groq, Resend.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your keys
npm run dev
```

## Firebase Rules (REQUIRED — paste in Firebase Console → Firestore → Rules)

See `firestore.rules` and `storage.rules`. Deploy with:
```bash
npx firebase-tools deploy --only firestore:rules,storage
```

Or paste manually in the Firebase Console and click **Publish**.

## User Flow

```
/ → /onboarding (account → verify → profile)
  → /interests  (hobbies, goals, preferences)
  → /skill-pool (AI-matched pool + custom idea input)
  → /survey     (3-question calibration quiz)
  → /dashboard  (7-day plan + streak)
  → /post-quest (deepen / new / extend)
```

## Env Vars

See `.env.example` for all required keys.
