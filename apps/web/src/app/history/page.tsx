"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface HistoryMatch {
  id: string;
  mode: string;
  status: string;
  finishReason: string | null;
  startedAt: string;
  endedAt: string | null;
  players: Array<{
    userId: string;
    username: string;
    isWinner: boolean;
    sequencesCompleted: number;
    chipColor: string;
  }>;
}

export default function HistoryPage() {
  const router = useRouter();
  const [myId, setMyId] = useState<string | null>(null);
  const [matches, setMatches] = useState<HistoryMatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const me = await apiFetch<{ user: { id: string } }>("/auth/me");
        setMyId(me.user.id);
        const res = await apiFetch<{ matches: HistoryMatch[] }>("/matches/history");
        setMatches(res.matches);
      } catch {
        router.push("/login");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [router]);

  return (
    <main className="mx-auto max-w-4xl p-4 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Historial de Partidas (W/L)</h1>
        <Link
          href="/"
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
        >
          ← Volver al Lobby
        </Link>
      </div>

      {loading ? (
        <p className="text-slate-400">Cargando historial...</p>
      ) : matches.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">
          Todavía no has jugado ninguna partida. ¡Reta a un amigo desde el Lobby!
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((m) => {
            const me = m.players.find((p) => p.userId === myId);
            const opponent = m.players.find((p) => p.userId !== myId);
            const isWin = me?.isWinner;
            const isDraw = m.finishReason === "draw";

            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        isDraw
                          ? "bg-slate-700 text-slate-200"
                          : isWin
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {isDraw ? "EMPATE" : isWin ? "VICTORIA" : "DERROTA"}
                    </span>
                    <span className="font-medium text-white">
                      vs {opponent?.username ?? "Oponente"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {new Date(m.startedAt).toLocaleString()} · Motivo:{" "}
                    {m.finishReason ?? m.status}
                  </p>
                </div>
                <div className="text-right text-sm text-slate-300">
                  Secuencias: <strong>{me?.sequencesCompleted ?? 0}</strong> -{" "}
                  {opponent?.sequencesCompleted ?? 0}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
