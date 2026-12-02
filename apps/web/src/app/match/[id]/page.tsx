"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { BoardCell, CardCode, SanitizedGameState } from "@sequence/shared-types";
import { formatCardDisplay } from "@/lib/cards";
import { getSocket } from "@/lib/socket";

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const matchId = params.id;

  const [gameState, setGameState] = useState<SanitizedGameState | null>(null);
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rematchVotes, setRematchVotes] = useState<string[]>([]);

  useEffect(() => {
    const socket = getSocket();

    const onState = (state: SanitizedGameState) => {
      setGameState(state);
      setErrorMsg(null);
    };
    const onError = (err: { message: string }) => {
      setErrorMsg(err.message);
    };
    const onRematchStatus = (data: { matchId: string; votes: string[] }) => {
      if (data.matchId === matchId) {
        setRematchVotes(data.votes);
      }
    };
    const onMatchStarted = ({ matchId: newMatchId }: { matchId: string }) => {
      setRematchVotes([]);
      setSelectedCardIndex(null);
      router.push(`/match/${newMatchId}`);
    };

    socket.on("match:state", onState);
    socket.on("match:error", onError);
    socket.on("match:rematch_status", onRematchStatus);
    socket.on("match:started", onMatchStarted);

    socket.emit("match:join", { matchId });

    return () => {
      socket.off("match:state", onState);
      socket.off("match:error", onError);
      socket.off("match:rematch_status", onRematchStatus);
      socket.off("match:started", onMatchStarted);
    };
  }, [matchId, router]);

  const selectedCard: CardCode | null =
    gameState && selectedCardIndex !== null
      ? (gameState.myHand[selectedCardIndex] ?? null)
      : null;

  const isMyTurn = gameState ? gameState.currentTurnUserId === gameState.myUserId : false;
  const myPlayer = gameState?.players.find((p) => p.userId === gameState.myUserId);
  const opponent = gameState?.players.find((p) => p.userId !== gameState.myUserId);

  const deadCardSet = useMemo(() => {
    const set = new Set<CardCode>();
    if (!gameState) return set;
    for (const card of gameState.myHand) {
      const info = formatCardDisplay(card);
      if (info.isOneEyedJack || info.isTwoEyedJack) continue;
      let hasOpen = false;
      for (const row of gameState.board) {
        for (const cell of row) {
          if (cell.card === card && cell.chipTeam === null) {
            hasOpen = true;
            break;
          }
        }
        if (hasOpen) break;
      }
      if (!hasOpen) set.add(card);
    }
    return set;
  }, [gameState]);

  function isCellHighlighted(cell: BoardCell): boolean {
    if (!selectedCard || !isMyTurn || !myPlayer) return false;
    if (cell.card === "FREE") return false;
    const info = formatCardDisplay(selectedCard);
    if (info.isTwoEyedJack) return cell.chipTeam === null;
    if (info.isOneEyedJack) {
      return cell.chipTeam !== null && cell.chipTeam !== myPlayer.teamIndex && !cell.locked;
    }
    return cell.card === selectedCard && cell.chipTeam === null;
  }

  function handleCellClick(cell: BoardCell) {
    if (!gameState || !isMyTurn || !selectedCard) return;
    if (!isCellHighlighted(cell)) return;

    getSocket().emit("match:play_card", {
      matchId: gameState.matchId,
      card: selectedCard,
      row: cell.row,
      col: cell.col,
    });
    setSelectedCardIndex(null);
  }

  function handleDiscardDead(card: CardCode) {
    if (!gameState || !isMyTurn) return;
    getSocket().emit("match:discard_dead", {
      matchId: gameState.matchId,
      card,
    });
    setSelectedCardIndex(null);
  }

  function handleForfeit() {
    if (!gameState) return;
    if (window.confirm("¿Seguro que quieres rendirte en esta partida?")) {
      getSocket().emit("match:forfeit", { matchId: gameState.matchId });
    }
  }

  function handleRematch() {
    if (!gameState) return;
    getSocket().emit("match:rematch", { matchId: gameState.matchId });
  }

  if (!gameState) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
        <p className="text-slate-300">Conectando a la mesa de Sequence...</p>
        <Link href="/" className="text-sm text-blue-400 hover:underline">
          Volver al Lobby
        </Link>
      </main>
    );
  }

  const mySequences = gameState.completedSequences.filter(
    (s) => s.teamIndex === myPlayer?.teamIndex
  ).length;
  const oppSequences = gameState.completedSequences.filter(
    (s) => s.teamIndex === opponent?.teamIndex
  ).length;

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-between p-2 sm:p-4">
      {/* Top Bar */}
      <header className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                opponent?.connected ? "bg-emerald-400" : "bg-rose-500"
              }`}
            />
            <span className="text-sm font-semibold text-white">
              {opponent?.username ?? "Oponente"}
            </span>
          </div>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-emerald-300">
            Secuencias: {oppSequences}/{gameState.sequencesRequired}
          </span>
        </div>

        <div
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            gameState.status === "finished"
              ? "bg-amber-500/20 text-amber-300"
              : isMyTurn
                ? "bg-blue-600 text-white"
                : "bg-slate-800 text-slate-300"
          }`}
        >
          {gameState.status === "finished"
            ? "Partida Terminada"
            : isMyTurn
              ? "TU TURNO"
              : `Turno de ${opponent?.username ?? "rival"}`}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Mazo: {gameState.deckRemainingCount}</span>
          {gameState.status === "active" && (
            <button
              onClick={handleForfeit}
              className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
            >
              Rendirse
            </button>
          )}
        </div>
      </header>

      {errorMsg && (
        <div className="mb-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-center text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* 10x10 Board */}
      <section className="mx-auto w-full max-w-[600px] aspect-square">
        <div className="grid h-full w-full grid-cols-10 grid-rows-10 gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1.5 shadow-2xl">
          {gameState.board.flat().map((cell) => {
            const display = formatCardDisplay(cell.card);
            const highlighted = isCellHighlighted(cell);
            const isLastMove =
              gameState.lastMove?.row === cell.row && gameState.lastMove?.col === cell.col;
            const chipOwner =
              cell.chipTeam !== null
                ? gameState.players.find((p) => p.teamIndex === cell.chipTeam)
                : null;

            return (
              <button
                key={`${cell.row}-${cell.col}`}
                type="button"
                onClick={() => handleCellClick(cell)}
                disabled={!highlighted}
                className={`relative flex flex-col items-center justify-center rounded border text-[10px] font-bold leading-none transition sm:text-xs ${
                  cell.card === "FREE"
                    ? "border-amber-500/60 bg-amber-500/20 text-amber-300"
                    : highlighted
                      ? "cursor-pointer border-yellow-400 bg-yellow-400/20 ring-2 ring-yellow-400"
                      : isLastMove
                        ? "border-sky-400 bg-slate-800"
                        : "border-slate-700/80 bg-slate-950 text-slate-200"
                }`}
              >
                {cell.card === "FREE" ? (
                  <span>★</span>
                ) : (
                  <>
                    <span className={display.isRed ? "text-rose-400" : "text-slate-100"}>
                      {display.rank}
                    </span>
                    <span className={display.isRed ? "text-rose-400" : "text-slate-300"}>
                      {display.suitSymbol}
                    </span>
                  </>
                )}

                {/* Chip overlay (color + shape for accessibility) */}
                {chipOwner && (
                  <span
                    className={`pointer-events-none absolute inset-1 flex items-center justify-center rounded-full border-2 shadow-md ${
                      chipOwner.chipColor === "blue"
                        ? "border-blue-200 bg-blue-600/90"
                        : "border-emerald-200 bg-emerald-600/90"
                    } ${cell.locked ? "ring-2 ring-amber-400" : ""}`}
                  >
                    <span className="text-[9px] text-white">
                      {chipOwner.chipColor === "blue" ? "●" : "◆"}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Player Hand */}
      <section className="mt-2 rounded-xl border border-slate-800 bg-slate-900 p-3">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
          <span>
            Tu mano ({myPlayer?.chipColor === "blue" ? "● Azul" : "◆ Verde"}) · Secuencias:{" "}
            <strong>
              {mySequences}/{gameState.sequencesRequired}
            </strong>
          </span>
          {selectedCard && (
            <span className="text-yellow-300">
              {formatCardDisplay(selectedCard).isTwoEyedJack
                ? "Jack de 2 ojos: elige cualquier casilla libre"
                : formatCardDisplay(selectedCard).isOneEyedJack
                  ? "Jack de 1 ojo: remueve una ficha rival no bloqueada"
                  : "Elige una de las casillas iluminadas en el tablero"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {gameState.myHand.map((card, idx) => {
            const display = formatCardDisplay(card);
            const isSelected = selectedCardIndex === idx;
            const isDead = deadCardSet.has(card);

            return (
              <div key={`${card}-${idx}`} className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  disabled={!isMyTurn || gameState.status !== "active"}
                  onClick={() => setSelectedCardIndex(isSelected ? null : idx)}
                  className={`flex h-16 w-12 flex-col items-center justify-center rounded-lg border text-sm font-bold shadow transition sm:h-20 sm:w-14 sm:text-base ${
                    isSelected
                      ? "-translate-y-2 border-yellow-400 bg-slate-800 ring-2 ring-yellow-400"
                      : "border-slate-700 bg-slate-950 hover:border-slate-500"
                  } disabled:opacity-60`}
                >
                  <span className={display.isRed ? "text-rose-400" : "text-white"}>
                    {display.rank}
                  </span>
                  <span className={display.isRed ? "text-rose-400" : "text-slate-300"}>
                    {display.suitSymbol}
                  </span>
                </button>
                {isDead && isMyTurn && !gameState.deadCardDiscardedThisTurn && (
                  <button
                    type="button"
                    onClick={() => handleDiscardDead(card)}
                    className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-500"
                  >
                    Dead
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* End of Match Modal */}
      {gameState.status === "finished" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="mb-2 text-2xl font-bold text-white">
              {gameState.finishReason === "draw"
                ? "¡Empate!"
                : gameState.winnerTeamIndex === myPlayer?.teamIndex
                  ? "¡Ganaste!"
                  : "Derrota"}
            </h2>
            <p className="mb-6 text-sm text-slate-400">
              Motivo: {gameState.finishReason === "sequences" ? "2 Secuencias" : gameState.finishReason}
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={handleRematch}
                disabled={rematchVotes.includes(gameState.myUserId)}
                className="w-full rounded-lg bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {rematchVotes.includes(gameState.myUserId)
                  ? `Esperando rival (${rematchVotes.length}/2)...`
                  : "Pedir Revancha"}
              </button>
              <Link
                href="/"
                className="w-full rounded-lg border border-slate-700 py-2.5 text-sm text-slate-200 hover:bg-slate-800"
              >
                Volver al Lobby
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
