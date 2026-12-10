"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RulesModal } from "@/components/RulesModal";
import { SequixLogo } from "@/components/SequixLogo";
import { ApiError, apiFetch } from "@/lib/api";
import { disconnectSocket, getSocket } from "@/lib/socket";

interface UserProfile {
  id: string;
  username: string;
  email: string;
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  currentStreak: number;
  activeMatchId: string | null;
}

interface FriendsResponse {
  friends: Array<{
    friendshipId: string;
    user: { id: string; username: string; avatarColor: string };
    presence: "online" | "in-game" | "offline";
  }>;
  incomingRequests: Array<{
    friendshipId: string;
    from: { id: string; username: string; avatarColor: string };
  }>;
  outgoingRequests: Array<{
    friendshipId: string;
    to: { id: string; username: string; avatarColor: string };
  }>;
}

interface ActiveMatchSummary {
  id: string;
  mode: string;
  startedAt: string;
  opponent: { userId: string; username: string; avatarColor: string } | null;
  isMyTurn: boolean;
  mySequences: number;
  opponentSequences: number;
}

interface IncomingInvite {
  inviteId: string;
  fromUserId: string;
  fromUsername: string;
}

export default function LobbyPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [friendsData, setFriendsData] = useState<FriendsResponse | null>(null);
  const [activeMatches, setActiveMatches] = useState<ActiveMatchSummary[]>([]);
  const [activeTab, setActiveTab] = useState<"friends" | "requests" | "search">("friends");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ id: string; username: string }>>([]);
  const [searching, setSearching] = useState(false);
  const [incomingInvite, setIncomingInvite] = useState<IncomingInvite | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: "info" | "error" } | null>(
    null
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const loadLobby = useCallback(async () => {
    try {
      setLoadError(null);
      const [me, fr, activeRes] = await Promise.all([
        apiFetch<{ user: UserProfile }>("/auth/me"),
        apiFetch<FriendsResponse>("/friends"),
        apiFetch<{ matches: ActiveMatchSummary[] }>("/matches/active"),
      ]);
      setUser(me.user);
      setFriendsData(fr);
      setActiveMatches(activeRes.matches);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      setLoadError(
        err instanceof Error ? err.message : "No se pudo conectar con el servidor de juego."
      );
    }
  }, [router]);

  useEffect(() => {
    loadLobby();
  }, [loadLobby]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();

    const onInviteReceived = (invite: IncomingInvite) => {
      setIncomingInvite(invite);
    };
    const onMatchStarted = ({ matchId }: { matchId: string }) => {
      router.push(`/match/${matchId}`);
    };
    const onInviteDeclined = ({ byUsername }: { byUsername: string }) => {
      setStatusMsg({ text: `${byUsername} rechazó la invitación.`, tone: "info" });
    };
    const onInviteError = ({ message }: { message: string }) => {
      setStatusMsg({ text: message, tone: "error" });
    };
    const onRefresh = () => {
      loadLobby();
    };

    socket.on("invite:received", onInviteReceived);
    socket.on("match:started", onMatchStarted);
    socket.on("invite:declined", onInviteDeclined);
    socket.on("invite:error", onInviteError);
    socket.on("friends:updated", onRefresh);
    socket.on("presence:changed", onRefresh);

    const interval = setInterval(loadLobby, 15000);

    return () => {
      clearInterval(interval);
      socket.off("invite:received", onInviteReceived);
      socket.off("match:started", onMatchStarted);
      socket.off("invite:declined", onInviteDeclined);
      socket.off("invite:error", onInviteError);
      socket.off("friends:updated", onRefresh);
      socket.off("presence:changed", onRefresh);
    };
  }, [user, router, loadLobby]);

  const knownRelations = useMemo(() => {
    const map = new Map<string, "friend" | "incoming" | "outgoing">();
    if (!friendsData) return map;
    for (const f of friendsData.friends) map.set(f.user.id, "friend");
    for (const r of friendsData.incomingRequests) map.set(r.from.id, "incoming");
    for (const r of friendsData.outgoingRequests) map.set(r.to.id, "outgoing");
    return map;
  }, [friendsData]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      setStatusMsg({ text: "Escribe al menos 2 letras para buscar jugadores.", tone: "error" });
      return;
    }
    setSearching(true);
    try {
      const res = await apiFetch<{ users: Array<{ id: string; username: string }> }>(
        `/users/search?q=${encodeURIComponent(q)}`
      );
      setSearchResults(res.users);
      if (res.users.length === 0) {
        setStatusMsg({ text: `No encontramos jugadores con "${q}".`, tone: "info" });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      setStatusMsg({
        text: err instanceof Error ? err.message : "Error al buscar jugadores.",
        tone: "error",
      });
    } finally {
      setSearching(false);
    }
  }

  async function sendFriendRequest(addresseeId: string) {
    try {
      await apiFetch("/friends/request", {
        method: "POST",
        body: JSON.stringify({ addresseeId }),
      });
      setStatusMsg({ text: "Solicitud enviada.", tone: "info" });
      setSearchResults([]);
      setSearchQuery("");
      await loadLobby();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      setStatusMsg({
        text: err instanceof Error ? err.message : "No se pudo enviar la solicitud.",
        tone: "error",
      });
    }
  }

  async function acceptFriend(friendshipId: string) {
    try {
      await apiFetch(`/friends/${friendshipId}/accept`, { method: "POST" });
      setStatusMsg({ text: "Amigo agregado.", tone: "info" });
      await loadLobby();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      setStatusMsg({
        text: err instanceof Error ? err.message : "No se pudo aceptar la solicitud.",
        tone: "error",
      });
    }
  }

  async function removeFriend(friendshipId: string) {
    try {
      await apiFetch(`/friends/${friendshipId}`, { method: "DELETE" });
      await loadLobby();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      setStatusMsg({
        text: err instanceof Error ? err.message : "No se pudo actualizar la amistad.",
        tone: "error",
      });
    }
  }

  function inviteToMatch(toUserId: string) {
    setStatusMsg({ text: "Invitación enviada. Esperando respuesta...", tone: "info" });
    getSocket().emit("invite:send", { toUserId });
  }

  function respondInvite(accept: boolean) {
    if (!incomingInvite) return;
    getSocket().emit("invite:respond", { inviteId: incomingInvite.inviteId, accept });
    setIncomingInvite(null);
  }

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      disconnectSocket();
      router.push("/login");
    }
  }

  if (loadError && !user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="glass-panel max-w-md rounded-2xl p-6 text-center">
          <SequixLogo size="md" />
          <p className="mt-4 text-sm text-rose-300">{loadError}</p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={loadLobby}
              className="rounded-xl bg-gradient-to-r from-sky-400 to-indigo-600 px-4 py-2 text-xs font-bold text-white"
            >
              Reintentar
            </button>
            <Link
              href="/login"
              className="rounded-xl border border-sky-300/25 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/50"
            >
              Ir a Login
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-400">
        <SequixLogo size="md" />
        <p className="text-sm">Cargando...</p>
      </main>
    );
  }

  const winRate =
    user.gamesPlayed > 0 ? Math.round((user.gamesWon / user.gamesPlayed) * 100) : 0;
  const totalRequests =
    (friendsData?.incomingRequests.length ?? 0) + (friendsData?.outgoingRequests.length ?? 0);

  return (
    <main className="mx-auto max-w-4xl p-4 md:p-7">
      {/* Compact Header */}
      <header className="glass-panel mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 font-bold text-white shadow-md">
            {user.username.slice(0, 1).toUpperCase()}
          </div>
          <div className="flex items-center gap-2">
            <SequixLogo size="sm" />
            <span className="text-sm text-slate-400">· {user.username}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="rounded-xl border border-sky-300/20 bg-navy-deep/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-sky-400/50"
          >
            Reglas
          </button>
          <Link
            href="/history"
            className="rounded-xl border border-indigo-400/30 bg-navy-deep/70 px-3 py-1.5 text-xs font-semibold text-indigo-300 transition hover:border-indigo-400/60"
          >
            Historial
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl border border-rose-400/30 bg-navy-deep/70 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:border-rose-400/60"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Single Sleek Stats Strip */}
      <section className="glass-panel mb-4 flex flex-wrap items-center justify-around gap-3 rounded-2xl px-4 py-3">
        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Partidas
          </p>
          <p className="font-display text-lg font-bold text-white">{user.gamesPlayed}</p>
        </div>
        <div className="h-6 w-px bg-slate-400/15" />
        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            Ganadas
          </p>
          <p className="font-display text-lg font-bold text-emerald-400">{user.gamesWon}</p>
        </div>
        <div className="h-6 w-px bg-slate-400/15" />
        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-400">
            Perdidas
          </p>
          <p className="font-display text-lg font-bold text-rose-400">{user.gamesLost}</p>
        </div>
        <div className="h-6 w-px bg-slate-400/15" />
        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
            Efectividad
          </p>
          <p className="font-display text-lg font-bold text-sky-400">
            {winRate}%{" "}
            {user.currentStreak > 1 && (
              <span className="ml-1 text-xs text-amber-400">🔥{user.currentStreak}</span>
            )}
          </p>
        </div>
      </section>

      {(statusMsg || loadError) && (
        <div
          className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
            statusMsg?.tone === "error" || loadError
              ? "border-rose-400/45 bg-rose-950/60 text-rose-200"
              : "border-sky-400/35 bg-navy-mid/80 text-sky-100"
          }`}
        >
          <span>{loadError ?? statusMsg?.text}</span>
          <button
            type="button"
            onClick={() => {
              setStatusMsg(null);
              setLoadError(null);
            }}
            className="text-xs font-semibold underline opacity-80 hover:opacity-100"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* 2-Zone Focus: Tabbed Social Hub + Invitations/Active Matches */}
      <div className="grid items-start gap-4 md:grid-cols-[1.2fr_0.8fr]">
        {/* Left: Unified Tabbed Social Hub */}
        <section className="glass-panel rounded-2xl p-4 sm:p-5">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-sky-300/15 bg-navy-deep/75 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("friends")}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                activeTab === "friends"
                  ? "border border-sky-400/40 bg-gradient-to-r from-sky-400/20 to-indigo-400/25 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Amigos ({friendsData?.friends.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("requests")}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                activeTab === "requests"
                  ? "border border-sky-400/40 bg-gradient-to-r from-sky-400/20 to-indigo-400/25 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Solicitudes ({totalRequests})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("search")}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                activeTab === "search"
                  ? "border border-sky-400/40 bg-gradient-to-r from-sky-400/20 to-indigo-400/25 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Buscar
            </button>
          </div>

          {activeTab === "friends" && (
            <div className="space-y-2.5">
              {!friendsData || friendsData.friends.length === 0 ? (
                <div className="inner-tile rounded-xl p-4 text-sm text-slate-400">
                  Aún no tienes amigos agregados. Usa la pestaña <strong>Buscar</strong> para
                  encontrar a tu amigo.
                </div>
              ) : (
                friendsData.friends.map((f) => (
                  <div
                    key={f.friendshipId}
                    className="inner-tile flex items-center justify-between gap-2 rounded-xl px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white ${
                          f.presence === "online"
                            ? "bg-gradient-to-br from-emerald-400 to-sky-600"
                            : "bg-slate-700"
                        }`}
                      >
                        {f.user.username.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{f.user.username}</p>
                        <p
                          className={`flex items-center gap-1.5 text-[11px] ${
                            f.presence === "online" ? "text-emerald-400" : "text-slate-400"
                          }`}
                        >
                          <span
                            className={`inline-block h-1.5 w-1.5 rounded-full ${
                              f.presence === "online"
                                ? "bg-emerald-400 shadow-[0_0_6px_#34d399]"
                                : "bg-slate-500"
                            }`}
                          />
                          {f.presence === "online" ? "En línea" : "Desconectado"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={f.presence !== "online"}
                        onClick={() => inviteToMatch(f.user.id)}
                        className="rounded-xl bg-gradient-to-r from-sky-400 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        Invitar
                      </button>
                      <button
                        type="button"
                        title="Eliminar amigo"
                        onClick={() => removeFriend(f.friendshipId)}
                        className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-400 hover:border-rose-400/50 hover:text-rose-300"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "requests" && (
            <div className="space-y-4">
              {friendsData && friendsData.incomingRequests.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Recibidas
                  </p>
                  <div className="space-y-2">
                    {friendsData.incomingRequests.map((req) => (
                      <div
                        key={req.friendshipId}
                        className="inner-tile flex items-center justify-between rounded-xl px-3.5 py-2.5"
                      >
                        <span className="text-sm font-medium text-white">{req.from.username}</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => acceptFriend(req.friendshipId)}
                            className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            Aceptar
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFriend(req.friendshipId)}
                            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-rose-300"
                          >
                            Rechazar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {friendsData && friendsData.outgoingRequests.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Enviadas
                  </p>
                  <div className="space-y-2">
                    {friendsData.outgoingRequests.map((req) => (
                      <div
                        key={req.friendshipId}
                        className="inner-tile flex items-center justify-between rounded-xl px-3.5 py-2.5"
                      >
                        <span className="text-sm text-white">
                          {req.to.username}{" "}
                          <span className="ml-1.5 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                            Pendiente
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFriend(req.friendshipId)}
                          className="text-xs font-semibold text-rose-400 hover:underline"
                        >
                          Cancelar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {totalRequests === 0 && (
                <div className="inner-tile rounded-xl p-4 text-sm text-slate-400">
                  No tienes solicitudes pendientes.
                </div>
              )}
            </div>
          )}

          {activeTab === "search" && (
            <div className="space-y-3">
              <form onSubmit={handleSearch} className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Nombre de jugador..."
                  className="flex-1 rounded-xl border border-slate-400/20 bg-navy-deep/80 px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={searching}
                  className="rounded-xl bg-gradient-to-r from-sky-400 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow disabled:opacity-50"
                >
                  {searching ? "..." : "Buscar"}
                </button>
              </form>

              {searchResults.map((u) => {
                const rel = knownRelations.get(u.id);
                return (
                  <div
                    key={u.id}
                    className="inner-tile flex items-center justify-between rounded-xl px-3.5 py-2.5"
                  >
                    <span className="text-sm font-medium text-white">{u.username}</span>
                    {rel === "friend" ? (
                      <span className="text-xs font-semibold text-emerald-400">Ya es amigo</span>
                    ) : rel === "outgoing" ? (
                      <span className="text-xs text-amber-300">Solicitud enviada</span>
                    ) : rel === "incoming" ? (
                      <span className="text-xs text-sky-300">Te envió solicitud</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sendFriendRequest(u.id)}
                        className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        + Agregar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Live Invite + Active Unfinished Matches (max 5) */}
        <div className="space-y-4">
          {incomingInvite && (
            <section className="glass-panel rounded-2xl border-emerald-400/50 bg-gradient-to-br from-emerald-950/60 to-navy-mid/90 p-5 text-center">
              <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-rose-400 to-amber-600 text-lg font-bold text-white shadow">
                {incomingInvite.fromUsername.slice(0, 1).toUpperCase()}
              </div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
                Invitación a jugar
              </p>
              <p className="mt-1 text-base font-bold text-white">{incomingInvite.fromUsername}</p>
              <p className="mb-4 mt-1 text-xs text-slate-300">
                Quiere echar una partida contigo ahora.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => respondInvite(true)}
                  className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-600 py-2.5 text-xs font-extrabold text-slate-950 shadow"
                >
                  Aceptar
                </button>
                <button
                  type="button"
                  onClick={() => respondInvite(false)}
                  className="w-full rounded-xl border border-slate-600/50 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Rechazar
                </button>
              </div>
            </section>
          )}

          {/* Active Unfinished Matches (Max 5) */}
          <section className="glass-panel rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-white">
                Partidas en curso ({activeMatches.length}/5)
              </h2>
              <button
                type="button"
                onClick={loadLobby}
                className="text-[11px] text-slate-400 hover:text-sky-300"
              >
                Actualizar
              </button>
            </div>

            {activeMatches.length === 0 ? (
              <div className="inner-tile rounded-xl p-4 text-xs text-slate-400">
                No tienes partidas sin terminar. Invita a un amigo en línea para empezar una nueva.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeMatches.map((m) => (
                  <div
                    key={m.id}
                    className="inner-tile flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        vs {m.opponent?.username ?? "Oponente"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        <span className={m.isMyTurn ? "font-semibold text-sky-400" : ""}>
                          {m.isMyTurn ? "Tu turno" : "Turno del rival"}
                        </span>{" "}
                        · {m.mySequences}-{m.opponentSequences}
                      </p>
                    </div>
                    <Link
                      href={`/match/${m.id}`}
                      className="shrink-0 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:brightness-105"
                    >
                      Retomar
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </main>
  );
}
