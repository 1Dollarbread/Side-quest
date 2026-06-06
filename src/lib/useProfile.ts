"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { SideQuestUser } from "@/types";

interface ProfileState {
  profile: SideQuestUser | null;
  /** true while auth or the fetch is still in progress — never redirect while pending */
  pending: boolean;
  error: string;
  refresh: () => void;
}

export function useProfile(): ProfileState {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<SideQuestUser | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  const runId = useRef(0);

  function doFetch(): void {
    const id = ++runId.current;

    if (!user) {
      setProfile(null);
      setFetching(false);
      return;
    }

    setFetching(true);
    setError("");

    user
      .getIdToken(true)
      .then((token) =>
        fetch("/api/user", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        })
      )
      .then((res) => res.json() as Promise<{ user?: SideQuestUser; error?: string }>)
      .then((json) => {
        if (id !== runId.current) return;
        setProfile(json.user ?? null);
      })
      .catch((e: unknown) => {
        if (id !== runId.current) return;
        setError(e instanceof Error ? e.message : "Could not load profile");
      })
      .finally(() => {
        if (id === runId.current) setFetching(false);
      });
  }

  useEffect(() => {
    if (authLoading) return;
    doFetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  return {
    profile,
    pending: authLoading || fetching,
    error,
    refresh: doFetch,
  };
}
