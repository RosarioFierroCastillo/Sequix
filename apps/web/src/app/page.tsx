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

interface IncomingInvite {
  inviteId: string;
  fromUserId: string;
  fromUsername: string;
}

export default function LobbyPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [friendsData, setFriendsData] = useState<FriendsResponse | null>(null);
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
      const me = await apiFetch<{ user: UserProfile }>("/auth/me");
      setUser(me.user);
      const fr = await apiFetch<FriendsResponse>("/friends");
      setFriendsData(fr);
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
      setStatusMsg({ text: `${byUsername} rechazó el duelo.`, tone: "info" });
    };
    const onInviteError = ({ message }: { message: string }) => {
      setStatusMsg({ text: message, tone: "error" });
    };
    const onFriendsUpdated = () => {
      loadLobby();
    };
    const onPresenceChanged = () => {
      loadLobby();
    };

    socket.on("invite:received", onInviteReceived);
    socket.on("match:started", onMatchStarted);
    socket.on("invite:declined", onInviteDeclined);
    socket.on("invite:error", onInviteError);
    socket.on("friends:updated", onFriendsUpdated);
    socket.on("presence:changed", onPresenceChanged);

    const interval = setInterval(loadLobby, 15000);

    return () => {
      clearInterval(interval);
      socket.off("invite:received", onInviteReceived);
      socket.off("match:started", onMatchStarted);
      socket.off("invite:declined", onInviteDeclined);
      socket.off("invite:error", onInviteError);
      socket.off("friends:updated", onFriendsUpdated);
      socket.off("presence:changed", onPresenceChanged);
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
      setStatusMsg({ text: "Solicitud de amistad enviada.", tone: "info" });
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
      setStatusMsg({ text: "¡Nuevo rival agregado a tu lista de amigos!", tone: "info" });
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
    setStatusMsg({ text: "Invitación enviada. Esperando respuesta en la mesa...", tone: "info" });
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
        <div className="wood-panel max-w-md rounded-2xl p-6 text-center">
          <SequixLogo size="md" />
          <p className="mt-4 text-sm text-rose-200">{loadError}</p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={loadLobby}
              className="rounded-xl bg-gradient-to-b from-gold-bright to-gold px-4 py-2 text-xs font-bold uppercase tracking-wider text-wood-dark"
            >
              Reintentar
            </button>
            <Link
              href="/login"
              className="rounded-xl border border-gold/30 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-gold/10"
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
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 text-amber-200/80">
        <SequixLogo size="md" />
        <p className="text-sm">Preparando el salón de juego...</p>
      </main>
    );
  }

  const winRate =
    user.gamesPlayed > 0 ? Math.round((user.gamesWon / user.gamesPlayed) * 100) : 0;

  return (
    <main className="mx-auto max-w-5xl p-4 md:p-8">
      {/* Top Bar */}
      <header className="wood-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
        <div className="flex items-center gap-4">
          <SequixLogo size="md" />
          <div className="hidden h-8 w-px bg-gold/25 sm:block" />
          <div className="hidden sm:block">
            <p className="text-[11px] uppercase tracking-widest text-amber-200/60">Jugador</p>
            <p className="font-semibold text-gold-bright">{user.username}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="rounded-xl border border-gold/35 bg-felt-deep/80 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-amber-100 transition hover:bg-gold/15"
          >
            Reglas
          </button>
          <Link
            href="/history"
            className="rounded-xl border border-gold/35 bg-felt-deep/80 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-gold-bright transition hover:bg-gold/15"
          >
            Crónica W/L
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl border border-rose-400/35 bg-rose-950/40 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-rose-200 transition hover:bg-rose-900/50"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Active Match Rejoin Banner */}
      {user.activeMatchId && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-bright/70 bg-gradient-to-r from-amber-900/50 via-wood-mid to-amber-900/50 p-4 shadow-lg">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-wider text-gold-bright">
              Partida en Curso
            </p>
            <p className="text-xs text-amber-100/80">
              Tienes un duelo activo esperándote en la mesa.
            </p>
          </div>
          <Link
            href={`/match/${user.activeMatchId}`}
            className="rounded-xl bg-gradient-to-b from-gold-bright to-gold px-5 py-2 font-display text-xs font-extrabold uppercase tracking-widest text-wood-dark shadow hover:brightness-105"
          >
            Volver a la Mesa →
          </Link>
        </div>
      )}

      {/* Incoming Duel Invite */}
      {incomingInvite && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-emerald-400/70 bg-emerald-950/75 p-4 shadow-xl">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-wider text-emerald-300">
              ¡Desafío 1v1 en la Mesa!
            </p>
            <p className="text-sm text-amber-50">
              <strong>{incomingInvite.fromUsername}</strong> te está retando a una partida de
              Sequix.
            </p>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => respondInvite(true)}
              className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow hover:brightness-105"
            >
              Aceptar Duelo
            </button>
            <button
              type="button"
              onClick={() => respondInvite(false)}
              className="rounded-xl border border-amber-200/25 bg-wood-dark px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-wood-mid"
            >
              Rechazar
            </button>
          </div>
        </div>
      )}

      {(statusMsg || loadError) && (
        <div
          className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
            statusMsg?.tone === "error" || loadError
              ? "border-rose-400/45 bg-rose-950/60 text-rose-200"
              : "border-gold/40 bg-wood-dark/80 text-amber-100"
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

      {/* Player Medallions / Stats */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="wood-panel rounded-2xl p-4 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-200/65">
            Duelos
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-50">{user.gamesPlayed}</p>
        </div>
        <div className="wood-panel rounded-2xl p-4 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300/80">
            Victorias
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-300">{user.gamesWon}</p>
        </div>
        <div className="wood-panel rounded-2xl p-4 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-rose-300/80">
            Derrotas
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-rose-300">{user.gamesLost}</p>
        </div>
        <div className="wood-panel rounded-2xl p-4 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-gold-bright/80">
            Efectividad
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-gold-bright">
            {winRate}%{" "}
            {user.currentStreak > 1 && (
              <span className="ml-1 text-xs text-amber-300">🔥{user.currentStreak}</span>
            )}
          </p>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Friends & Requests */}
        <section className="wood-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between border-b border-gold/20 pb-3">
            <h2 className="font-display text-lg font-bold tracking-wide text-gold-bright">
              Mesa de Amigos
            </h2>
            <button
              type="button"
              onClick={loadLobby}
              className="rounded-lg border border-gold/25 px-2.5 py-1 text-xs text-amber-200/80 hover:bg-gold/10"
            >
              Actualizar
            </button>
          </div>

          {!friendsData || friendsData.friends.length === 0 ? (
            <div className="felt-inset rounded-xl p-4 text-sm text-amber-100/75">
              Aún no tienes amigos en tu mesa. Busca el usuario de tu amigo a la derecha para
              enviarle solicitud.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {friendsData.friends.map((f) => (
                <li
                  key={f.friendshipId}
                  className="felt-inset flex items-center justify-between gap-2 rounded-xl px-3.5 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-3 w-3 rounded-full ring-2 ring-black/40 ${
                        f.presence === "online"
                          ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                          : f.presence === "in-game"
                            ? "bg-amber-400"
                            : "bg-stone-500"
                      }`}
                    />
                    <div>
                      <p className="font-semibold text-amber-50">{f.user.username}</p>
                      <p className="text-[11px] text-amber-200/65">
                        {f.presence === "online"
                          ? "Listo para jugar"
                          : f.presence === "in-game"
                            ? "En partida"
                            : "Desconectado"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={f.presence !== "online"}
                      onClick={() => inviteToMatch(f.user.id)}
                      className="rounded-lg bg-gradient-to-b from-gold-bright to-gold px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-wood-dark shadow transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      Jugar 1v1
                    </button>
                    <button
                      type="button"
                      title="Eliminar amigo"
                      onClick={() => removeFriend(f.friendshipId)}
                      className="rounded-lg border border-gold/20 px-2 py-1.5 text-xs text-amber-200/60 hover:border-rose-400/50 hover:text-rose-300"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Incoming Friend Requests */}
          {friendsData && friendsData.incomingRequests.length > 0 && (
            <div className="mt-5 border-t border-gold/20 pt-4">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-widest text-emerald-300">
                Solicitudes Recibidas
              </h3>
              <ul className="space-y-2">
                {friendsData.incomingRequests.map((req) => (
                  <li
                    key={req.friendshipId}
                    className="felt-inset flex items-center justify-between rounded-xl px-3.5 py-2.5"
                  >
                    <span className="text-sm font-medium text-amber-50">{req.from.username}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => acceptFriend(req.friendshipId)}
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        Aceptar
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFriend(req.friendshipId)}
                        className="rounded-lg border border-gold/20 px-2.5 py-1 text-xs text-amber-200/80 hover:bg-rose-950/60"
                      >
                        Rechazar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Outgoing Friend Requests */}
          {friendsData && friendsData.outgoingRequests.length > 0 && (
            <div className="mt-5 border-t border-gold/20 pt-4">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-widest text-amber-200/70">
                Solicitudes Enviadas
              </h3>
              <ul className="space-y-2">
                {friendsData.outgoingRequests.map((req) => (
                  <li
                    key={req.friendshipId}
                    className="felt-inset flex items-center justify-between rounded-xl px-3.5 py-2"
                  >
                    <div>
                      <span className="text-sm text-amber-50">{req.to.username}</span>
                      <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        Pendiente
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFriend(req.friendshipId)}
                      className="text-xs text-amber-200/70 hover:text-rose-300"
                    >
                      Cancelar
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Search Players */}
        <section className="wood-panel rounded-2xl p-6">
          <h2 className="mb-4 border-b border-gold/20 pb-3 font-display text-lg font-bold tracking-wide text-gold-bright">
            Invitar Jugador
          </h2>
          <form onSubmit={handleSearch} className="mb-4 flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre de jugador..."
              className="flex-1 rounded-xl border border-gold/30 bg-felt-deep/90 px-3.5 py-2 text-sm text-amber-50 placeholder-amber-200/35 focus:border-gold-bright focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="rounded-xl border border-gold/40 bg-wood-warm px-4 py-2 text-xs font-bold uppercase tracking-wider text-gold-bright transition hover:bg-gold/15 disabled:opacity-50"
            >
              {searching ? "..." : "Buscar"}
            </button>
          </form>

          {searchResults.length > 0 && (
            <ul className="space-y-2">
              {searchResults.map((u) => {
                const rel = knownRelations.get(u.id);
                return (
                  <li
                    key={u.id}
                    className="felt-inset flex items-center justify-between rounded-xl px-3.5 py-2.5"
                  >
                    <span className="text-sm font-medium text-amber-50">{u.username}</span>
                    {rel === "friend" ? (
                      <span className="text-xs font-semibold text-emerald-300">Ya es amigo</span>
                    ) : rel === "outgoing" ? (
                      <span className="text-xs text-amber-300">Solicitud enviada</span>
                    ) : rel === "incoming" ? (
                      <span className="text-xs text-emerald-200">Te envió solicitud</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sendFriendRequest(u.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow hover:bg-emerald-500"
                      >
                        + Agregar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </main>
  );
}
