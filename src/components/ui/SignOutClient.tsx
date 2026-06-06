"use client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";

export function SignOutClient(): React.ReactElement {
  const router = useRouter();
  function handleSignOut(): void {
    signOut(auth).then(() => router.push("/login")).catch(console.error);
  }
  return (
    <button
      onClick={handleSignOut}
      className="focus-ring inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink ring-1 ring-ink/10 transition hover:bg-red-50 hover:text-red-600 hover:ring-red-200"
    >
      <LogOut size={16} aria-hidden="true" /> Sign out
    </button>
  );
}
