"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BoardCell, CardCode, SanitizedGameState } from "@sequence/shared-types";
import { PlayingCard } from "@/components/PlayingCard";
import { PokerChip } from "@/components/PokerChip";
import { RulesModal } from "@/components/RulesModal";
import { SequixLogo } from "@/components/SequixLogo";
import { formatCardDisplay } from "@/lib/cards";
import { getSocket } from "@/lib/socket";

/**
 * Feature flag for board target hints ("pistas").
 * Disabled by default per user request; set to `true` to re-enable visual target highlights.
 */
const BOARD_HINTS_ENABLED = false;

function reconcileOrderedHand(prevOrder: CardCode[], serverHand: CardCode[]): CardCode[] {
  if (prevOrder.length === 0) return [...serverHand];

  const remainingCounts = new Map<CardCode, number>();
  for (const c of serverHand) {
    remainingCounts.set(c, (remainingCounts.get(c) ?? 0) + 1);
  }

  const nextOrder: CardCode[] = [];
  for (const c of prevOrder) {
    const count = remainingCounts.get(c) ?? 0;
    if (count > 0) {
      nextOrder.push(c);
      remainingCounts.set(c, count - 1);
    }
  }

  for (const [card, count] of remainingCounts.entries()) {
    for (let i = 0; i < count; i++) {
      nextOrder.push(card);
    }
  }

  return nextOrder;
}

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const matchId = params.id;

  const [gameState, setGameState] = useState<SanitizedGameState | null>(null);
  const [orderedHand, setOrderedHand] = useState<CardCode[]>([]);
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);
  const [hoveredCardIndex, setHoveredCardIndex] = useState<number | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [swapSourceIndex, setSwapSourceIndex] = useState<number | null>(null);
  const [endModalDismissed, setEndModalDismissed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rematchVotes, setRematchVotes] = useState<string[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const prevTurnUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    setEndModalDismissed(false);
    const socket = getSocket();

    const joinMatch = () => {
      socket.emit("match:join", { matchId });
    };

    const onState = (state: SanitizedGameState) => {
      if (
        state.status === "active" &&
        prevTurnUserIdRef.current !== null &&
        prevTurnUserIdRef.current !== state.myUserId &&
        state.currentTurnUserId === state.myUserId &&
        typeof navigator !== "undefined" &&
        typeof navigator.vibrate === "function"
      ) {
        navigator.vibrate([40, 35, 55]);
      }
      prevTurnUserIdRef.current = state.currentTurnUserId;

      setGameState(state);
      setOrderedHand((prev) => reconcileOrderedHand(prev, state.myHand));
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
      setHoveredCardIndex(null);
      setIsReordering(false);
      setSwapSourceIndex(null);
      setEndModalDismissed(false);
      setOrderedHand([]);
      router.push(`/match/${newMatchId}`);
    };

    socket.on("connect", joinMatch);
    socket.on("match:state", onState);
    socket.on("match:error", onError);
    socket.on("match:rematch_status", onRematchStatus);
    socket.on("match:started", onMatchStarted);

    joinMatch();

    return () => {
      socket.off("connect", joinMatch);
      socket.off("match:state", onState);
      socket.off("match:error", onError);
      socket.off("match:rematch_status", onRematchStatus);
      socket.off("match:started", onMatchStarted);
    };
  }, [matchId, router]);

  const activePreviewIndex = isReordering ? null : (selectedCardIndex ?? hoveredCardIndex);
  const activeCard: CardCode | null =
    activePreviewIndex !== null ? (orderedHand[activePreviewIndex] ?? null) : null;

  const selectedCard: CardCode | null =
    !isReordering && selectedCardIndex !== null ? (orderedHand[selectedCardIndex] ?? null) : null;

  const isFinished = gameState ? gameState.status !== "active" : false;
  const isMyTurn = gameState && !isFinished ? gameState.currentTurnUserId === gameState.myUserId : false;
  const myPlayer = gameState?.players.find((p) => p.userId === gameState.myUserId);
  const opponent = gameState?.players.find((p) => p.userId !== gameState.myUserId);

  const deadCardSet = useMemo(() => {
    const set = new Set<CardCode>();
    if (!gameState) return set;
    for (const card of orderedHand) {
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
  }, [gameState, orderedHand]);

  function isValidBoardTarget(cell: BoardCell, card: CardCode | null): boolean {
    if (!card || !isMyTurn || !myPlayer || isFinished) return false;
    if (cell.card === "FREE") return false;
    const info = formatCardDisplay(card);
    if (info.isTwoEyedJack) return cell.chipTeam === null;
    if (info.isOneEyedJack) {
      return cell.chipTeam !== null && cell.chipTeam !== myPlayer.teamIndex && !cell.locked;
    }
    return cell.card === card && cell.chipTeam === null;
  }

  function handleCellClick(cell: BoardCell) {
    if (!gameState || !isMyTurn || !selectedCard || isReordering || isFinished) return;
    if (!isValidBoardTarget(cell, selectedCard)) return;

    getSocket().emit("match:play_card", {
      matchId: gameState.matchId,
      card: selectedCard,
      row: cell.row,
      col: cell.col,
    });
    setSelectedCardIndex(null);
    setHoveredCardIndex(null);
  }

  function handleHandCardClick(idx: number) {
    if (isFinished) return;
    if (isReordering) {
      if (swapSourceIndex === null) {
        setSwapSourceIndex(idx);
      } else if (swapSourceIndex === idx) {
        setSwapSourceIndex(null);
      } else {
        setOrderedHand((prev) => {
          const copy = [...prev];
          const tmp = copy[swapSourceIndex]!;
          copy[swapSourceIndex] = copy[idx]!;
          copy[idx] = tmp;
          return copy;
        });
        setSwapSourceIndex(null);
      }
      return;
    }
    setSelectedCardIndex(selectedCardIndex === idx ? null : idx);
  }

  function toggleReorderMode() {
    if (isFinished) return;
    setIsReordering((prev) => !prev);
    setSwapSourceIndex(null);
    setSelectedCardIndex(null);
    setHoveredCardIndex(null);
  }

  function handleDiscardDead(card: CardCode) {
    if (!gameState || !isMyTurn || isReordering || isFinished) return;
    getSocket().emit("match:discard_dead", {
      matchId: gameState.matchId,
      card,
    });
    setSelectedCardIndex(null);
    setHoveredCardIndex(null);
  }

  function handleForfeit() {
    if (!gameState || isFinished) return;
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
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
        <SequixLogo size="md" />
        <p className="text-sm text-slate-300">
          {errorMsg ?? "Cargando partida..."}
        </p>
        <Link
          href="/"
          className="rounded-xl border border-sky-300/30 px-4 py-2 text-xs font-semibold text-sky-300 hover:border-sky-400/60"
        >
          ← Volver al Inicio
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
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-between gap-1 p-1 sm:gap-2.5 sm:p-4">
      {/* Opponent & Table Header */}
      <header className="glass-panel flex flex-wrap items-center justify-between gap-2 rounded-xl sm:rounded-2xl px-2.5 py-2 sm:px-4 sm:py-2.5">
        <div className="flex items-center gap-2 sm:gap-3">
          {opponent && <PokerChip color={opponent.chipColor} size="sm" />}
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  opponent?.connected ? "bg-emerald-400 shadow-[0_0_6px_#34d399]" : "bg-rose-500"
                }`}
              />
              <span className="text-xs sm:text-sm font-bold text-white">
                {opponent?.username ?? "Oponente"}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-0.5">
              {Array.from({ length: opponent?.handCount ?? 0 }).map((_, i) => (
                <span key={i} className="card-back-pattern inline-block h-3 w-2 rounded-[2px]" />
              ))}
            </div>
          </div>

          <div className="ml-1 flex items-center gap-1" title="Secuencias del rival">
            {Array.from({ length: gameState.sequencesRequired }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2 w-4 rounded-full transition ${
                  idx < oppSequences
                    ? "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.85)]"
                    : "bg-slate-400/20"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Turn / Read-Only Indicator */}
        <div
          className={`rounded-full border px-3 py-0.5 sm:px-4 sm:py-1 text-[10px] sm:text-xs font-bold tracking-wide ${
            isFinished
              ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
              : isMyTurn
                ? "border-sky-400/60 bg-gradient-to-r from-sky-400/25 to-indigo-500/25 text-sky-200"
                : "border-slate-500/25 bg-navy-deep/70 text-slate-400"
          }`}
        >
          {isFinished
            ? "Partida finalizada · Solo lectura"
            : isMyTurn
              ? "Tu Turno"
              : `Turno de ${opponent?.username ?? "rival"}`}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/"
            className="rounded-lg border border-sky-300/25 bg-navy-deep/70 px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-slate-200 hover:border-sky-400/50"
          >
            Inicio
          </Link>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="rounded-lg border border-sky-300/25 bg-navy-deep/70 px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-slate-200 hover:border-sky-400/50"
          >
            Reglas
          </button>
          {gameState.status === "active" && (
            <button
              type="button"
              onClick={handleForfeit}
              className="rounded-lg border border-rose-400/35 bg-rose-950/40 px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-rose-300 hover:bg-rose-900/50"
            >
              Rendirse
            </button>
          )}
        </div>
      </header>

      {/* Banner when End Modal is closed to inspect final board */}
      {isFinished && endModalDismissed && (
        <div className="glass-panel flex flex-wrap items-center justify-between gap-2 rounded-xl border-amber-400/40 px-3 py-2 text-xs">
          <span className="text-amber-200">
            Tablero bloqueado (vista final de la partida).
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEndModalDismissed(false)}
              className="rounded-lg bg-gradient-to-r from-sky-400 to-indigo-600 px-3 py-1 font-bold text-white"
            >
              Ver resultado / Revancha
            </button>
            <Link
              href="/"
              className="rounded-lg border border-slate-500/40 px-3 py-1 font-semibold text-slate-200"
            >
              Salir
            </Link>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-1 text-center text-xs font-medium text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Center Table: Larger 10x10 Board + Side Deck Info */}
      <div className="flex flex-1 flex-col items-center justify-center gap-1 sm:gap-2 lg:flex-row lg:items-center">
        <section className="glass-panel relative w-full max-w-[660px] aspect-square rounded-xl sm:rounded-2xl p-0.5 sm:p-2.5">
          <div className="relative grid h-full w-full grid-cols-10 grid-rows-10 gap-[2px] sm:gap-1.5 rounded-lg sm:rounded-xl bg-navy-deep/75 p-0.5 sm:p-1.5">
            {gameState.board.flat().map((cell) => {
              const canPlay = isValidBoardTarget(cell, selectedCard);
              const showHint = BOARD_HINTS_ENABLED && isValidBoardTarget(cell, activeCard);
              const isLastMove =
                gameState.lastMove?.row === cell.row && gameState.lastMove?.col === cell.col;
              const chipOwner =
                cell.chipTeam !== null
                  ? gameState.players.find((p) => p.teamIndex === cell.chipTeam)
                  : null;

              return (
                <PlayingCard
                  key={`${cell.row}-${cell.col}`}
                  card={cell.card}
                  variant="board"
                  highlighted={showHint}
                  canPlay={canPlay}
                  isLastMove={isLastMove}
                  disabled={!canPlay}
                  onClick={() => handleCellClick(cell)}
                >
                  {chipOwner && <PokerChip color={chipOwner.chipColor} locked={cell.locked} />}
                </PlayingCard>
              );
            })}

            {/* Gold/Amber SVG Overlay for Completed Sequences */}
            {gameState.completedSequences.length > 0 && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0.5 sm:inset-1.5 h-[calc(100%-0.25rem)] w-[calc(100%-0.25rem)] sm:h-[calc(100%-0.75rem)] sm:w-[calc(100%-0.75rem)] z-20"
              >
                {gameState.completedSequences.map((seq, idx) => {
                  const first = seq.cells[0];
                  const last = seq.cells[seq.cells.length - 1];
                  if (!first || !last) return null;
                  const x1 = first.col * 10 + 5;
                  const y1 = first.row * 10 + 5;
                  const x2 = last.col * 10 + 5;
                  const y2 = last.row * 10 + 5;
                  return (
                    <line
                      key={idx}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#fbbf24"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeOpacity="0.9"
                    />
                  );
                })}
              </svg>
            )}
          </div>
        </section>

        {/* Compact Deck & Last Played Card Tray */}
        <aside className="glass-panel flex w-full max-w-[660px] items-center justify-between gap-2 rounded-xl sm:rounded-2xl px-2.5 py-1 sm:px-4 sm:py-2.5 lg:w-40 lg:flex-col lg:py-4">
          <div className="flex items-center gap-2.5 lg:flex-col lg:text-center">
            <div className="card-back-pattern flex h-9 w-7 sm:h-12 sm:w-9 items-center justify-center rounded-md shadow">
              <span className="font-display text-[10px] sm:text-xs font-bold text-indigo-200">
                {gameState.deckRemainingCount}
              </span>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-wider text-slate-400">Mazo</p>
              <p className="text-[11px] sm:text-xs font-semibold text-white">
                {gameState.deckRemainingCount} cartas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 lg:flex-col lg:text-center">
            {gameState.discardPileTop ? (
              <div className="h-9 w-7 sm:h-12 sm:w-9">
                <PlayingCard card={gameState.discardPileTop} variant="board" disabled />
              </div>
            ) : (
              <div className="flex h-9 w-7 sm:h-12 sm:w-9 items-center justify-center rounded-md border border-dashed border-sky-300/30 text-[10px] text-slate-500">
                —
              </div>
            )}
            <div>
              <p className="text-[9px] uppercase tracking-wider text-slate-400">Última</p>
              <p className="text-[11px] sm:text-xs font-semibold text-sky-300">
                {gameState.discardPileTop ?? "Sin jugadas"}
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Player Hand Dock: Always 1 single row for all 7 cards */}
      <section className="glass-panel rounded-xl sm:rounded-2xl px-1.5 py-1.5 sm:px-3.5 sm:py-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs">
          <div className="flex items-center gap-2">
            {myPlayer && <PokerChip color={myPlayer.chipColor} size="sm" />}
            <span className="font-semibold text-sky-100">{myPlayer?.username}</span>
            <div className="flex items-center gap-1" title="Tus secuencias">
              {Array.from({ length: gameState.sequencesRequired }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2 w-4 rounded-full transition ${
                    idx < mySequences
                      ? "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]"
                      : "bg-slate-400/20"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline font-medium text-sky-300">
              {isFinished
                ? "Partida terminada (solo lectura)"
                : isReordering
                  ? swapSourceIndex !== null
                    ? "Toca otra carta para intercambiarla"
                    : "Toca dos cartas para cambiar su orden"
                  : !isMyTurn
                    ? "Esperando jugada del rival..."
                    : selectedCard
                      ? formatCardDisplay(selectedCard).isTwoEyedJack
                        ? "Jack de 2 ojos: toca cualquier casilla libre"
                        : formatCardDisplay(selectedCard).isOneEyedJack
                          ? "Jack de 1 ojo: toca una ficha rival no bloqueada"
                          : "Toca la carta correspondiente en el tablero"
                      : "Selecciona una carta para jugar"}
            </span>
            {!isFinished && (
              <button
                type="button"
                onClick={toggleReorderMode}
                className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
                  isReordering
                    ? "border-sky-400 bg-sky-400 text-slate-950"
                    : "border-sky-300/25 bg-navy-deep/70 text-slate-200 hover:border-sky-400/50"
                }`}
              >
                {isReordering ? "Listo" : "Ordenar mano"}
              </button>
            )}
          </div>
        </div>

        <p className="mb-1.5 text-center text-[10px] font-medium text-sky-300 sm:hidden">
          {isFinished
            ? "Partida terminada · Solo lectura"
            : isReordering
              ? swapSourceIndex !== null
                ? "Toca otra carta para intercambiar"
                : "Toca dos cartas para ordenar"
              : !isMyTurn
                ? "Esperando al rival..."
                : selectedCard
                  ? "Toca la casilla en el tablero"
                  : "Selecciona una carta"}
        </p>

        <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-end sm:justify-center sm:gap-2.5 pt-1">
          {orderedHand.map((card, idx) => {
            const isSelected = isReordering ? swapSourceIndex === idx : selectedCardIndex === idx;
            const isDead = deadCardSet.has(card);

            return (
              <div key={`${card}-${idx}`} className="flex min-w-0 flex-col items-center gap-1">
                <PlayingCard
                  card={card}
                  variant="hand"
                  selected={isSelected}
                  isDead={isDead}
                  disabled={isFinished || (!isReordering && !isMyTurn)}
                  onClick={() => handleHandCardClick(idx)}
                  onMouseEnter={() => {
                    if (!isReordering && !isFinished) setHoveredCardIndex(idx);
                  }}
                  onMouseLeave={() => {
                    if (!isReordering && !isFinished) setHoveredCardIndex(null);
                  }}
                />
                {!isFinished &&
                  !isReordering &&
                  isDead &&
                  isMyTurn &&
                  !gameState.deadCardDiscardedThisTurn && (
                    <button
                      type="button"
                      onClick={() => handleDiscardDead(card)}
                      className="w-full rounded bg-amber-500 px-1 py-0.5 text-[8px] sm:text-[10px] font-bold uppercase tracking-tight text-slate-950 shadow hover:bg-amber-400"
                    >
                      Dead
                    </button>
                  )}
              </div>
            );
          })}
        </div>
      </section>

      {/* End of Match Modal (now closeable to inspect final board!) */}
      {isFinished && !endModalDismissed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="glass-panel relative w-full max-w-sm rounded-2xl p-7 text-center">
            <button
              type="button"
              onClick={() => setEndModalDismissed(true)}
              aria-label="Cerrar para ver tablero"
              className="absolute right-3 top-3 rounded-lg border border-slate-500/30 px-2 py-1 text-xs font-semibold text-slate-300 hover:border-sky-400/50 hover:text-white"
            >
              ✕
            </button>

            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-400/40 bg-sky-500/15 text-2xl shadow-lg">
              {gameState.finishReason === "draw"
                ? "⚖"
                : gameState.winnerTeamIndex === myPlayer?.teamIndex
                  ? "🏆"
                  : "🎴"}
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              {gameState.finishReason === "draw"
                ? "¡Empate!"
                : gameState.winnerTeamIndex === myPlayer?.teamIndex
                  ? "¡Ganaste!"
                  : "Perdiste"}
            </h2>
            <p className="mb-6 mt-1.5 text-sm text-slate-400">
              {gameState.finishReason === "sequences"
                ? "2 secuencias completadas"
                : gameState.finishReason === "forfeit"
                  ? "Por rendición"
                  : gameState.finishReason}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleRematch}
                disabled={rematchVotes.includes(gameState.myUserId)}
                className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-600 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-105 disabled:opacity-50"
              >
                {rematchVotes.includes(gameState.myUserId)
                  ? `Esperando rival (${rematchVotes.length}/2)...`
                  : "Pedir Revancha"}
              </button>
              <button
                type="button"
                onClick={() => setEndModalDismissed(true)}
                className="w-full rounded-xl border border-sky-400/40 bg-navy-deep/80 py-2.5 text-xs font-semibold text-sky-300 hover:border-sky-400"
              >
                Ver tablero final
              </button>
              <Link
                href="/"
                className="w-full rounded-xl border border-slate-600/40 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Volver al Inicio
              </Link>
            </div>
          </div>
        </div>
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </main>
  );
}
