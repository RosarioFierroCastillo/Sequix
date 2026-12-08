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

/**
 * Reconciles a player's custom card order with the latest authoritative hand from the server.
 * Preserves existing relative order (even with duplicate card codes) and appends newly drawn cards.
 */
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

  // Append any newly drawn cards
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rematchVotes, setRematchVotes] = useState<string[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const prevTurnUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const socket = getSocket();

    const joinMatch = () => {
      socket.emit("match:join", { matchId });
    };

    const onState = (state: SanitizedGameState) => {
      // Vibrate subtly on supported mobile devices (Android) when turn switches from rival to me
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

  const isMyTurn = gameState ? gameState.currentTurnUserId === gameState.myUserId : false;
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
    if (!card || !isMyTurn || !myPlayer) return false;
    if (cell.card === "FREE") return false;
    const info = formatCardDisplay(card);
    if (info.isTwoEyedJack) return cell.chipTeam === null;
    if (info.isOneEyedJack) {
      return cell.chipTeam !== null && cell.chipTeam !== myPlayer.teamIndex && !cell.locked;
    }
    return cell.card === card && cell.chipTeam === null;
  }

  function handleCellClick(cell: BoardCell) {
    if (!gameState || !isMyTurn || !selectedCard || isReordering) return;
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
    setIsReordering((prev) => !prev);
    setSwapSourceIndex(null);
    setSelectedCardIndex(null);
    setHoveredCardIndex(null);
  }

  function handleDiscardDead(card: CardCode) {
    if (!gameState || !isMyTurn || isReordering) return;
    getSocket().emit("match:discard_dead", {
      matchId: gameState.matchId,
      card,
    });
    setSelectedCardIndex(null);
    setHoveredCardIndex(null);
  }

  function handleForfeit() {
    if (!gameState) return;
    if (window.confirm("¿Seguro que quieres rendirte en este duelo?")) {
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
        <p className="text-sm text-amber-100/80">
          {errorMsg ?? "Preparando cartas y tablero de Sequix..."}
        </p>
        <Link
          href="/"
          className="rounded-xl border border-gold/40 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-gold-bright hover:bg-gold/15"
        >
          ← Volver al Salón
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
      <header className="wood-panel flex flex-wrap items-center justify-between gap-2 rounded-xl sm:rounded-2xl px-2.5 py-2 sm:px-4 sm:py-2.5">
        <div className="flex items-center gap-2 sm:gap-3">
          {opponent && <PokerChip color={opponent.chipColor} size="sm" />}
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  opponent?.connected ? "bg-emerald-400" : "bg-rose-500"
                }`}
              />
              <span className="text-xs sm:text-sm font-bold text-amber-50">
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
                className={`flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full border text-[9px] sm:text-[10px] font-bold ${
                  idx < oppSequences
                    ? "border-gold-bright bg-gold text-wood-dark shadow-[0_0_8px_rgba(243,217,125,0.8)]"
                    : "border-gold/30 bg-felt-deep text-amber-200/30"
                }`}
              >
                ★
              </span>
            ))}
          </div>
        </div>

        {/* Turn Indicator */}
        <div
          className={`rounded-full border px-3 py-0.5 sm:px-4 sm:py-1 font-display text-[10px] sm:text-xs font-extrabold uppercase tracking-wider shadow ${
            gameState.status === "finished"
              ? "border-gold-bright bg-amber-900/70 text-gold-bright"
              : isMyTurn
                ? "border-gold-bright bg-gradient-to-b from-gold-bright to-gold text-wood-dark"
                : "border-gold/25 bg-felt-deep text-amber-100/70"
          }`}
        >
          {gameState.status === "finished"
            ? "Duelo Finalizado"
            : isMyTurn
              ? "★ Tu Turno ★"
              : `Turno: ${opponent?.username ?? "rival"}`}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="rounded-lg border border-gold/30 bg-felt-deep px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-amber-100 hover:bg-gold/15"
          >
            Reglas
          </button>
          {gameState.status === "active" && (
            <button
              type="button"
              onClick={handleForfeit}
              className="rounded-lg border border-rose-400/35 bg-rose-950/40 px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-rose-200 hover:bg-rose-900/50"
            >
              Rendirse
            </button>
          )}
        </div>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-1 text-center text-xs font-medium text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Center Table: Larger 10x10 Board + Side Deck Info */}
      <div className="flex flex-1 flex-col items-center justify-center gap-1 sm:gap-2 lg:flex-row lg:items-center">
        <section className="wood-panel relative w-full max-w-[660px] aspect-square rounded-lg sm:rounded-2xl p-0.5 sm:p-2.5">
          <div className="relative grid h-full w-full grid-cols-10 grid-rows-10 gap-[2px] sm:gap-1.5 rounded-md sm:rounded-xl bg-felt-deep/90 p-0.5 sm:p-1.5 shadow-inner">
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

            {/* Gold SVG Overlay for Completed Sequences */}
            {gameState.completedSequences.length > 0 && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-1 sm:inset-1.5 h-[calc(100%-0.5rem)] w-[calc(100%-0.5rem)] sm:h-[calc(100%-0.75rem)] sm:w-[calc(100%-0.75rem)] z-20"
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
                      stroke="#f3d97d"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeOpacity="0.88"
                    />
                  );
                })}
              </svg>
            )}
          </div>
        </section>

        {/* Compact Deck & Last Played Card Tray */}
        <aside className="wood-panel flex w-full max-w-[660px] items-center justify-between gap-2 rounded-lg sm:rounded-2xl px-2.5 py-1 sm:px-4 sm:py-2.5 lg:w-40 lg:flex-col lg:py-4">
          <div className="flex items-center gap-2.5 lg:flex-col lg:text-center">
            <div className="card-back-pattern flex h-9 w-7 sm:h-12 sm:w-9 items-center justify-center rounded-md shadow">
              <span className="font-display text-[10px] sm:text-xs font-bold text-gold-bright">
                {gameState.deckRemainingCount}
              </span>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-widest text-amber-200/60">Mazo</p>
              <p className="text-[11px] sm:text-xs font-semibold text-amber-50">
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
              <div className="flex h-9 w-7 sm:h-12 sm:w-9 items-center justify-center rounded-md border border-dashed border-gold/30 text-[10px] text-amber-200/40">
                —
              </div>
            )}
            <div>
              <p className="text-[9px] uppercase tracking-widest text-amber-200/60">Última</p>
              <p className="text-[11px] sm:text-xs font-semibold text-sky-300">
                {gameState.discardPileTop ?? "Sin jugadas"}
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Player Hand Dock: Always 1 single row for all 7 cards */}
      <section className="wood-panel rounded-lg sm:rounded-2xl px-1.5 py-1.5 sm:px-3.5 sm:py-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs">
          <div className="flex items-center gap-2">
            {myPlayer && <PokerChip color={myPlayer.chipColor} size="sm" />}
            <span className="font-semibold text-amber-50">{myPlayer?.username}</span>
            <div className="flex items-center gap-1" title="Tus secuencias">
              {Array.from({ length: gameState.sequencesRequired }).map((_, idx) => (
                <span
                  key={idx}
                  className={`flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full border text-[9px] sm:text-[10px] font-bold ${
                    idx < mySequences
                      ? "border-gold-bright bg-gold text-wood-dark shadow-[0_0_8px_rgba(243,217,125,0.8)]"
                      : "border-gold/30 bg-felt-deep text-amber-200/30"
                  }`}
                >
                  ★
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline font-medium text-gold-bright">
              {isReordering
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
            <button
              type="button"
              onClick={toggleReorderMode}
              className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition ${
                isReordering
                  ? "border-gold-bright bg-gold text-wood-dark"
                  : "border-gold/35 bg-felt-deep text-amber-100 hover:bg-gold/15"
              }`}
            >
              {isReordering ? "Listo" : "Ordenar mano"}
            </button>
          </div>
        </div>

        {/* Mobile contextual hint */}
        <p className="mb-1.5 text-center text-[10px] font-medium text-gold-bright sm:hidden">
          {isReordering
            ? swapSourceIndex !== null
              ? "Toca otra carta para intercambiar"
              : "Toca dos cartas para ordenar"
            : !isMyTurn
              ? "Esperando al rival..."
              : selectedCard
                ? "Toca la casilla en el tablero"
                : "Selecciona una carta"}
        </p>

        {/* Single-row 7-column grid on mobile; centered row on desktop */}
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
                  disabled={
                    gameState.status !== "active" || (!isReordering && !isMyTurn)
                  }
                  onClick={() => handleHandCardClick(idx)}
                  onMouseEnter={() => {
                    if (!isReordering) setHoveredCardIndex(idx);
                  }}
                  onMouseLeave={() => {
                    if (!isReordering) setHoveredCardIndex(null);
                  }}
                />
                {!isReordering && isDead && isMyTurn && !gameState.deadCardDiscardedThisTurn && (
                  <button
                    type="button"
                    onClick={() => handleDiscardDead(card)}
                    className="w-full rounded bg-amber-600 px-1 py-0.5 text-[8px] sm:text-[10px] font-bold uppercase tracking-tight text-white shadow hover:bg-amber-500"
                  >
                    Dead
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* End of Match Victory/Defeat Modal */}
      {gameState.status === "finished" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="wood-panel w-full max-w-sm rounded-2xl p-7 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold-bright bg-gold/20 text-2xl text-gold-bright shadow-lg">
              {gameState.finishReason === "draw"
                ? "⚖"
                : gameState.winnerTeamIndex === myPlayer?.teamIndex
                  ? "🏆"
                  : "🎴"}
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-wider text-gold-bright">
              {gameState.finishReason === "draw"
                ? "¡Empate en la Mesa!"
                : gameState.winnerTeamIndex === myPlayer?.teamIndex
                  ? "¡Victoria!"
                  : "Derrota"}
            </h2>
            <p className="mt-2 mb-6 text-sm text-amber-100/75">
              Motivo:{" "}
              {gameState.finishReason === "sequences"
                ? "2 Secuencias completadas"
                : gameState.finishReason === "forfeit"
                  ? "Rendición"
                  : gameState.finishReason}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleRematch}
                disabled={rematchVotes.includes(gameState.myUserId)}
                className="w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-2.5 font-display text-sm font-extrabold uppercase tracking-wider text-white shadow-lg hover:brightness-105 disabled:opacity-50"
              >
                {rematchVotes.includes(gameState.myUserId)
                  ? `Esperando rival (${rematchVotes.length}/2)...`
                  : "Pedir Revancha"}
              </button>
              <Link
                href="/"
                className="w-full rounded-xl border border-gold/35 bg-felt-deep py-2.5 text-xs font-semibold uppercase tracking-wider text-gold-bright hover:bg-gold/15"
              >
                Volver al Salón
              </Link>
            </div>
          </div>
        </div>
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </main>
  );
}
