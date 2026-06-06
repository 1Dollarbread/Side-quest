import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

const APP_NAME = "sidequest-admin";

function getAdminApp(): App {
  const existing = getApps().find((a) => a.name === APP_NAME);
  if (existing) return existing;
  const raw = process.env.FIREBASE_PRIVATE_KEY;
  if (!raw) throw new Error("Missing FIREBASE_PRIVATE_KEY");
  return initializeApp(
    {
      credential: cert({
        projectId:   process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey:  raw.replace(/\\n/g, "\n"),
      }),
    },
    APP_NAME
  );
}

export const getAdminAuth = (): Auth      => getAuth(getAdminApp());
export const getAdminDb   = (): Firestore => getFirestore(getAdminApp());
