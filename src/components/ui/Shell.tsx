import { Compass } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutClient } from "./SignOutClient";

interface Props {
  children: ReactNode;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  showSignOut?: boolean;
}

export function Shell({ children, eyebrow, title, subtitle, showSignOut = false }: Props): React.ReactElement {
  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between pb-8">
        <Link href="/" className="focus-ring inline-flex items-center gap-2.5 rounded-lg text-lg font-black tracking-tight text-ink">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-white"><Compass size={22} /></span>
          SideQuest
        </Link>
        <nav>
          {showSignOut ? <SignOutClient /> : (
            <Link href="/login" className="focus-ring inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink ring-1 ring-ink/10 transition hover:bg-skyglass">
              Sign in
            </Link>
          )}
        </nav>
      </div>
      <div className="mx-auto grid w-full max-w-6xl gap-8">
        <header className="max-w-3xl fade-up">
          {eyebrow && <p className="mb-3 text-xs font-bold uppercase tracking-widest text-ember">{eyebrow}</p>}
          <h1 className="text-4xl font-black leading-tight text-ink sm:text-5xl">{title}</h1>
          {subtitle && <p className="mt-4 max-w-2xl text-lg leading-8 text-ink/70">{subtitle}</p>}
        </header>
        <div className="fade-up" style={{ animationDelay: "0.06s" }}>{children}</div>
      </div>
    </main>
  );
}
