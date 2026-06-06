# SideQuest — Setup Checklist

## 1. Fill in `.env.local`

Copy `.env.example` → `.env.local` and fill every value.

### Firebase Client keys (from Firebase Console → Project Settings → Your apps)
```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

### Firebase Admin keys (Firebase Console → Project Settings → Service Accounts → Generate new private key)
```
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
```
⚠️ The private key MUST be wrapped in double quotes in .env.local.
⚠️ The \n characters inside the key must stay as literal \n (not real newlines).

### Groq + Resend
```
GROQ_API_KEY=gsk_...
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=SideQuest <onboarding@resend.dev>
```

## 2. Verify your env vars loaded correctly

After `npm run dev`, open:
```
http://localhost:3000/api/debug-env
```

You should see `"allPresent": true` and `"adminSdkOk": true`.

If anything is false, the exact missing key will be listed.
This is the most common cause of "Missing or insufficient permissions".

## 3. Paste Firestore Security Rules

Firebase Console → Firestore → Rules → paste `firestore.rules` → Publish

## 4. Paste Storage Security Rules

Firebase Console → Storage → Rules → paste `storage.rules` → Publish

## 5. Enable Firebase Auth

Firebase Console → Authentication → Sign-in method → Email/Password → Enable

## 6. Run

```bash
npm install
npm run dev
```
