"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/apiClient";

interface Expense {
  id: string;
  montant_ttc: number;
  category: string;
  fournisseur: string;
  date_depense: string;
  source: string;
  chantiers?: { nom: string } | { nom: string }[] | null;
}
interface Quote {
  id: string;
  numero_devis: string;
  client_nom: string | null;
  total_ht: number;
  total_ttc: number;
}

const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(n));
const chantierName = (c: Expense["chantiers"]) => (Array.isArray(c) ? c[0]?.nom : c?.nom) ?? "—";

export function Validation({ token, role }: { token: string; role: string }) {
  const [data, setData] = useState<{ expenses: Expense[]; quotes: Quote[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<{ expenses: Expense[]; quotes: Quote[] }>("/api/validation", token));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }, [token]);
  useEffect(() => void load(), [load]);

  async function decide(id: string, decision: "valide" | "refuse") {
    setPending(id);
    try {
      await api(`/api/expenses/${id}/decision`, token, { method: "POST", body: JSON.stringify({ decision }) });
      setData((d) => d && { ...d, expenses: d.expenses.filter((x) => x.id !== id) });
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Erreur.");
      void load();
    } finally {
      setPending(null);
    }
  }

  return (
    <section aria-label="Validation" className="validation">
      {error && <p role="alert" className="error">{error}</p>}
      {!data && !error && <p className="muted">Chargement…</p>}
      {data && (
        <>
          <h2>Dépenses à valider <span className="badge">{data.expenses.length}</span></h2>
          {data.expenses.length === 0 && <p className="muted">Rien en attente. 👌</p>}
          <ul className="list">
            {data.expenses.map((x) => (
              <li key={x.id} className="card row">
                <div>
                  <strong>{eur(x.montant_ttc)}</strong> · {x.fournisseur}
                  <div className="muted">{x.category} · {chantierName(x.chantiers)} · {x.date_depense}{x.source === "voice" ? " · 🎤" : ""}</div>
                </div>
                <div className="btns">
                  <button className="primary" disabled={pending === x.id} onClick={() => void decide(x.id, "valide")} aria-label={`Valider ${x.fournisseur}`}>Valider</button>
                  <button disabled={pending === x.id} onClick={() => void decide(x.id, "refuse")} aria-label={`Refuser ${x.fournisseur}`}>Refuser</button>
                </div>
              </li>
            ))}
          </ul>

          <h2>Devis brouillons <span className="badge">{data.quotes.length}</span></h2>
          {data.quotes.length === 0 && <p className="muted">Aucun brouillon.</p>}
          <ul className="list">
            {data.quotes.map((q) => (
              <li key={q.id} className="card row">
                <div><strong>{q.numero_devis}</strong> · {q.client_nom ?? "Client ?"}</div>
                <div>{eur(q.total_ht)} HT <span className="muted">({eur(q.total_ttc)} TTC)</span></div>
              </li>
            ))}
          </ul>
          {role === "comptable" && <p className="muted">Le marquage « payé » se fait via l'API (POST /api/expenses/:id/decision).</p>}
        </>
      )}
    </section>
  );
}
