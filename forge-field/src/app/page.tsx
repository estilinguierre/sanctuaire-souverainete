"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getBrowserClient } from "@/lib/db/browserClient";
import { LoginForm } from "@/components/LoginForm";
import { Chat } from "@/components/Chat";
import { Validation } from "@/components/Validation";

const VALIDATORS = ["chef_chantier", "comptable", "admin"];

export default function Home() {
  const supabase = getBrowserClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<"chat" | "validation">("chat");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  if (!supabase) {
    return (
      <main className="shell">
        <p role="alert" className="error card">Configuration manquante : NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY.</p>
      </main>
    );
  }
  if (!ready) return <main className="shell"><p className="muted center">Chargement…</p></main>;
  if (!session) return <main className="shell"><LoginForm supabase={supabase} /></main>;

  const role = String(session.user.app_metadata?.["role"] ?? "employe");
  const canValidate = VALIDATORS.includes(role);

  return (
    <main className="shell">
      <header className="top">
        <strong>Forge Field</strong>
        <nav aria-label="Sections">
          <button aria-pressed={tab === "chat"} onClick={() => setTab("chat")}>Jarvis</button>
          {canValidate && <button aria-pressed={tab === "validation"} onClick={() => setTab("validation")}>Validation</button>}
        </nav>
        <button onClick={() => void supabase.auth.signOut()} aria-label="Se déconnecter">Quitter</button>
      </header>
      {tab === "chat" || !canValidate ? <Chat token={session.access_token} /> : <Validation token={session.access_token} role={role} />}
    </main>
  );
}
