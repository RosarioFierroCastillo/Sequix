"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PokerChip } from "@/components/PokerChip";
import { SequixLogo } from "@/components/SequixLogo";
import { ApiError, apiFetch } from "@/lib/api";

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
    chipColor: "blue" | "green" | "red";
  }>;
}

export default function HistoryPage() {
  const router = useRouter();
  const [myId, setMyId] = useState<string | null>(null);
  const [matches, setMatches] = useState<HistoryMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const me = await apiFetch<{ user: { id: string } }>("/auth/me");
      setMyId(me.user.id);
      const res = await apiFetch<{ matches: HistoryMatch[] }>("/matches/history");
      setMatches(res.matches);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : "No se pudo cargar tu historial.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <main className="mx-auto max-w-4xl p-4 md:p-8">
      <header className="glass-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
        <div className="flex items-center gap-4">
          <SequixLogo size="sm" />
          <div className="h-6 w-px bg-sky-300/20" />
          <h1 className="font-display text-lg sm:text-xl font-bold text-white">
            Historial de Partidas
          </h1>
        </div>
        <Link
          href="/"
          className="rounded-xl border border-sky-300/25 bg-navy-deep/80 px-4 py-2 text-xs font-semibold text-sky-300 transition hover:border-sky-400/60"
        >
          ← Volver al Inicio
        </Link>
      </header>

      {errorMsg && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/50 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadHistory}
            className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Reintentar
          </button>
        </div>
      )}

      {loading ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-slate-400">
          Cargando historial...
        </div>
      ) : matches.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <p className="font-display text-lg text-white">Todavía no hay partidas terminadas</p>
          <p className="mt-2 text-sm text-slate-400">
            Vuelve al inicio e invita a un amigo a jugar.
          </p>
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
                className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4"
              >
                <div className="flex items-center gap-3.5">
                  {me && <PokerChip color={me.chipColor} locked={Boolean(isWin)} size="sm" />}
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          isDraw
                            ? "bg-slate-700 text-slate-200"
                            : isWin
                              ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                              : "bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/40"
                        }`}
                      >
                        {isDraw ? "EMPATE" : isWin ? "GANASTE" : "PERDISTE"}
                      </span>
                      <span className="font-semibold text-white">
                        vs {opponent?.username ?? "Oponente"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {new Date(m.startedAt).toLocaleString()} ·{" "}
                      {m.finishReason === "sequences"
                        ? "2 Secuencias"
                        : m.finishReason === "forfeit"
                          ? "Rendición"
                          : (m.finishReason ?? m.status)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="inner-tile rounded-xl px-4 py-2 text-right">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Secuencias</p>
                    <p className="font-display text-lg font-bold text-sky-300">
                      {me?.sequencesCompleted ?? 0}{" "}
                      <span className="text-xs text-slate-500">-</span>{" "}
                      {opponent?.sequencesCompleted ?? 0}
                    </p>
                  </div>
                  <Link
                    href={`/match/${m.id}`}
                    className="rounded-xl border border-sky-300/25 px-3 py-2 text-xs font-semibold text-sky-300 hover:border-sky-400/60"
                  >
                    Ver tablero
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
