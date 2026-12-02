"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { disconnectSocket, getSocket } from "@/lib/socket";

interface UserProfile {
  id: string;
  username: string;
  email: string;
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  currentStreak: number;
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
  const [incomingInvite, setIncomingInvite] = useState<IncomingInvite | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadLobby = useCallback(async () => {
    try {
      const me = await apiFetch<{ user: UserProfile }>("/auth/me");
      setUser(me.user);
      const fr = await apiFetch<FriendsResponse>("/friends");
      setFriendsData(fr);
    } catch {
      router.push("/login");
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
      setStatusMsg(`${byUsername} rechazó la invitación.`);
    };
    const onInviteError = ({ message }: { message: string }) => {
      setStatusMsg(message);
    };

    socket.on("invite:received", onInviteReceived);
    socket.on("match:started", onMatchStarted);
    socket.on("invite:declined", onInviteDeclined);
    socket.on("invite:error", onInviteError);

    const interval = setInterval(loadLobby, 10000);

    return () => {
      clearInterval(interval);
      socket.off("invite:received", onInviteReceived);
      socket.off("match:started", onMatchStarted);
      socket.off("invite:declined", onInviteDeclined);
      socket.off("invite:error", onInviteError);
    };
  }, [user, router, loadLobby]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    const res = await apiFetch<{ users: Array<{ id: string; username: string }> }>(
      `/users/search?q=${encodeURIComponent(searchQuery.trim())}`
    );
    setSearchResults(res.users);
  }

  async function sendFriendRequest(addresseeId: string) {
    try {
      await apiFetch("/friends/request", {
        method: "POST",
        body: JSON.stringify({ addresseeId }),
      });
      setStatusMsg("Solicitud de amistad enviada.");
      setSearchResults([]);
      setSearchQuery("");
      loadLobby();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "No se pudo enviar solicitud");
    }
  }

  async function acceptFriend(friendshipId: string) {
    await apiFetch(`/friends/${friendshipId}/accept`, { method: "POST" });
    loadLobby();
  }

  async function removeFriend(friendshipId: string) {
    await apiFetch(`/friends/${friendshipId}`, { method: "DELETE" });
    loadLobby();
  }

  function inviteToMatch(toUserId: string) {
    setStatusMsg("Invitación enviada. Esperando respuesta...");
    getSocket().emit("invite:send", { toUserId });
  }

  function respondInvite(accept: boolean) {
    if (!incomingInvite) return;
    getSocket().emit("invite:respond", { inviteId: incomingInvite.inviteId, accept });
    setIncomingInvite(null);
  }

  async function handleLogout() {
    await apiFetch("/auth/logout", { method: "POST" });
    disconnectSocket();
    router.push("/login");
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center text-slate-400">
        Cargando lobby...
      </main>
    );
  }

  const winRate =
    user.gamesPlayed > 0 ? Math.round((user.gamesWon / user.gamesPlayed) * 100) : 0;

  return (
    <main className="mx-auto max-w-5xl p-4 md:p-8">
      {/* Header */}
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Sequence Web</h1>
          <p className="text-sm text-slate-400">
            Hola, <span className="font-semibold text-blue-400">{user.username}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/history"
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
          >
            Historial W/L
          </Link>
          <button
            onClick={handleLogout}
            className="rounded-lg border border-red-500/40 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/10"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Incoming Match Invite Modal/Banner */}
      {incomingInvite && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-4">
          <p className="font-medium text-emerald-200">
            <strong>{incomingInvite.fromUsername}</strong> te está retando a una partida 1v1 de
            Sequence.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => respondInvite(true)}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Aceptar y Jugar
            </button>
            <button
              onClick={() => respondInvite(false)}
              className="rounded-lg bg-slate-800 px-4 py-1.5 text-sm text-slate-300 hover:bg-slate-700"
            >
              Rechazar
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="mb-6 flex items-center justify-between rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm text-blue-200">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="text-xs underline">
            Cerrar
          </button>
        </div>
      )}

      {/* Stats */}
      <section className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Partidas</p>
          <p className="text-2xl font-bold text-white">{user.gamesPlayed}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Ganadas</p>
          <p className="text-2xl font-bold text-emerald-400">{user.gamesWon}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Perdidas</p>
          <p className="text-2xl font-bold text-rose-400">{user.gamesLost}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Win Rate</p>
          <p className="text-2xl font-bold text-blue-400">{winRate}%</p>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Friends List */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Amigos</h2>
            <button onClick={loadLobby} className="text-xs text-slate-400 hover:text-white">
              Actualizar
            </button>
          </div>

          {!friendsData || friendsData.friends.length === 0 ? (
            <p className="text-sm text-slate-400">
              Aún no tienes amigos agregados. Busca a tu amigo por usuario a la derecha.
            </p>
          ) : (
            <ul className="space-y-3">
              {friendsData.friends.map((f) => (
                <li
                  key={f.friendshipId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        f.presence === "online"
                          ? "bg-emerald-400"
                          : f.presence === "in-game"
                            ? "bg-amber-400"
                            : "bg-slate-600"
                      }`}
                    />
                    <div>
                      <p className="font-medium text-white">{f.user.username}</p>
                      <p className="text-xs text-slate-400">
                        {f.presence === "online"
                          ? "En línea"
                          : f.presence === "in-game"
                            ? "En partida"
                            : "Desconectado"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={f.presence !== "online"}
                      onClick={() => inviteToMatch(f.user.id)}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Retar 1v1
                    </button>
                    <button
                      onClick={() => removeFriend(f.friendshipId)}
                      className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-400 hover:text-red-400"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Incoming Requests */}
          {friendsData && friendsData.incomingRequests.length > 0 && (
            <div className="mt-6 border-t border-slate-800 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-300">Solicitudes recibidas</h3>
              <ul className="space-y-2">
                {friendsData.incomingRequests.map((req) => (
                  <li
                    key={req.friendshipId}
                    className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2"
                  >
                    <span className="text-sm text-white">{req.from.username}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => acceptFriend(req.friendshipId)}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        Aceptar
                      </button>
                      <button
                        onClick={() => removeFriend(req.friendshipId)}
                        className="rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                      >
                        Rechazar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Search Users */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">Agregar Amigo</h2>
          <form onSubmit={handleSearch} className="mb-4 flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por username..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Buscar
            </button>
          </form>

          {searchResults.length > 0 && (
            <ul className="space-y-2">
              {searchResults.map((u) => (
                <li
                  key={u.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2"
                >
                  <span className="text-sm font-medium text-white">{u.username}</span>
                  <button
                    onClick={() => sendFriendRequest(u.id)}
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    + Agregar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
