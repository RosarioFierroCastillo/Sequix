"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { BoardCell, CardCode, SanitizedGameState } from "@sequence/shared-types";
import { PlayingCard } from "@/components/PlayingCard";
import { PokerChip } from "@/components/PokerChip";
import { RulesModal } from "@/components/RulesModal";
import { SequixLogo } from "@/components/SequixLogo";
import { formatCardDisplay } from "@/lib/cards";
import { getSocket } from "@/lib/socket";

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const matchId = params.id;

  const [gameState, setGameState] = useState<SanitizedGameState | null>(null);
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);
  const [hoveredCardIndex, setHoveredCardIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rematchVotes, setRematchVotes] = useState<string[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);

  useEffect(() => {
    const socket = getSocket();

    const joinMatch = () => {
      socket.emit("match:join", { matchId });
    };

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
      setHoveredCardIndex(null);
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

  // Selected card takes priority; hovering previews valid targets smoothly
  const activePreviewIndex = selectedCardIndex ?? hoveredCardIndex;
  const activeCard: CardCode | null =
    gameState && activePreviewIndex !== null
      ? (gameState.myHand[activePreviewIndex] ?? null)
      : null;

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
    if (!activeCard || !isMyTurn || !myPlayer) return false;
    if (cell.card === "FREE") return false;
    const info = formatCardDisplay(activeCard);
    if (info.isTwoEyedJack) return cell.chipTeam === null;
    if (info.isOneEyedJack) {
      return cell.chipTeam !== null && cell.chipTeam !== myPlayer.teamIndex && !cell.locked;
    }
    return cell.card === activeCard && cell.chipTeam === null;
  }

  function handleCellClick(cell: BoardCell) {
    if (!gameState || !isMyTurn || !selectedCard) return;
    const info = formatCardDisplay(selectedCard);
    if (cell.card === "FREE") return;
    const isValid = info.isTwoEyedJack
      ? cell.chipTeam === null
      : info.isOneEyedJack
        ? cell.chipTeam !== null && cell.chipTeam !== myPlayer?.teamIndex && !cell.locked
        : cell.card === selectedCard && cell.chipTeam === null;
    if (!isValid) return;

    getSocket().emit("match:play_card", {
      matchId: gameState.matchId,
      card: selectedCard,
      row: cell.row,
      col: cell.col,
    });
    setSelectedCardIndex(null);
    setHoveredCardIndex(null);
  }

  function handleDiscardDead(card: CardCode) {
    if (!gameState || !isMyTurn) return;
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
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between gap-2 p-2 sm:p-4">
      {/* Opponent & Table Header */}
      <header className="wood-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-3">
          {opponent && <PokerChip color={opponent.chipColor} size="sm" />}
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  opponent?.connected ? "bg-emerald-400" : "bg-rose-500"
                }`}
              />
              <span className="text-sm font-bold text-amber-50">
                {opponent?.username ?? "Oponente"}
              </span>
            </div>
            {/* Opponent mini card backs */}
            <div className="mt-1 flex items-center gap-1">
              {Array.from({ length: opponent?.handCount ?? 0 }).map((_, i) => (
                <span key={i} className="card-back-pattern inline-block h-3.5 w-2.5 rounded-[2px]" />
              ))}
            </div>
          </div>

          {/* Opponent Sequence Medallions */}
          <div className="ml-1 flex items-center gap-1" title="Secuencias del rival">
            {Array.from({ length: gameState.sequencesRequired }).map((_, idx) => (
              <span
                key={idx}
                className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold ${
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
          className={`rounded-full border px-4 py-1 font-display text-xs font-extrabold uppercase tracking-widest shadow ${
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
              : `Turno de ${opponent?.username ?? "rival"}`}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="rounded-lg border border-gold/30 bg-felt-deep px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-gold/15"
          >
            Reglas
          </button>
          {gameState.status === "active" && (
            <button
              type="button"
              onClick={handleForfeit}
              className="rounded-lg border border-rose-400/35 bg-rose-950/40 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-900/50"
            >
              Rendirse
            </button>
          )}
        </div>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-950/75 px-3 py-1.5 text-center text-xs font-medium text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Center Table: 10x10 Board + Side Deck Info */}
      <div className="flex flex-1 flex-col items-center justify-center gap-3 lg:flex-row lg:items-center">
        {/* Mahogany Wood Frame around 10x10 Board */}
        <section className="wood-panel relative w-full max-w-[590px] aspect-square rounded-2xl p-2 sm:p-3">
          <div className="relative grid h-full w-full grid-cols-10 grid-rows-10 gap-1 sm:gap-1.5 rounded-xl bg-felt-deep/90 p-1.5 shadow-inner">
            {gameState.board.flat().map((cell) => {
              const highlighted = isCellHighlighted(cell);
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
                  highlighted={highlighted}
                  isLastMove={isLastMove}
                  disabled={!highlighted || !selectedCard}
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
                className="pointer-events-none absolute inset-1.5 h-[calc(100%-0.75rem)] w-[calc(100%-0.75rem)] z-20"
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

        {/* Deck & Discard Tray */}
        <aside className="wood-panel flex w-full max-w-[590px] items-center justify-between gap-4 rounded-2xl px-4 py-2.5 lg:w-44 lg:flex-col lg:py-4">
          <div className="flex items-center gap-3 lg:flex-col lg:text-center">
            <div className="card-back-pattern flex h-12 w-9 sm:h-14 sm:w-10 items-center justify-center rounded-lg shadow">
              <span className="font-display text-xs font-bold text-gold-bright">
                {gameState.deckRemainingCount}
              </span>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-amber-200/60">Mazo</p>
              <p className="text-xs font-semibold text-amber-50">
                {gameState.deckRemainingCount} cartas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 lg:flex-col lg:text-center">
            {gameState.discardPileTop ? (
              <div className="h-12 w-9 sm:h-14 sm:w-10">
                <PlayingCard card={gameState.discardPileTop} variant="board" disabled />
              </div>
            ) : (
              <div className="flex h-12 w-9 sm:h-14 sm:w-10 items-center justify-center rounded-lg border border-dashed border-gold/30 text-[10px] text-amber-200/40">
                —
              </div>
            )}
            <div>
              <p className="text-[10px] uppercase tracking-widest text-amber-200/60">Última</p>
              <p className="text-xs font-semibold text-amber-50">
                {gameState.discardPileTop ?? "Sin jugadas"}
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Player Hand Dock */}
      <section className="wood-panel rounded-2xl px-3.5 py-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            {myPlayer && <PokerChip color={myPlayer.chipColor} size="sm" />}
            <span className="font-semibold text-amber-50">
              Tu mano ({myPlayer?.username})
            </span>
            <div className="flex items-center gap-1" title="Tus secuencias">
              {Array.from({ length: gameState.sequencesRequired }).map((_, idx) => (
                <span
                  key={idx}
                  className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold ${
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

          <span className="text-gold-bright font-medium">
            {!isMyTurn
              ? "Esperando jugada del rival..."
              : selectedCard
                ? formatCardDisplay(selectedCard).isTwoEyedJack
                  ? "Jack de 2 ojos: toca cualquier casilla libre en el tablero"
                  : formatCardDisplay(selectedCard).isOneEyedJack
                    ? "Jack de 1 ojo: toca una ficha rival no bloqueada para quitarla"
                    : "Toca una de las casillas iluminadas en dorado"
                : "Pasa el mouse o selecciona una carta de tu mano"}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-center gap-2 sm:gap-2.5 pt-2">
          {gameState.myHand.map((card, idx) => {
            const isSelected = selectedCardIndex === idx;
            const isDead = deadCardSet.has(card);

            return (
              <div key={`${card}-${idx}`} className="flex flex-col items-center gap-1.5">
                <PlayingCard
                  card={card}
                  variant="hand"
                  selected={isSelected}
                  isDead={isDead}
                  disabled={!isMyTurn || gameState.status !== "active"}
                  onClick={() => setSelectedCardIndex(isSelected ? null : idx)}
                  onMouseEnter={() => setHoveredCardIndex(idx)}
                  onMouseLeave={() => setHoveredCardIndex(null)}
                />
                {isDead && isMyTurn && !gameState.deadCardDiscardedThisTurn && (
                  <button
                    type="button"
                    onClick={() => handleDiscardDead(card)}
                    className="rounded-md bg-amber-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow hover:bg-amber-500"
                  >
                    Descartar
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
