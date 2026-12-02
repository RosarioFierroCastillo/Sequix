"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PlayingCard } from "@/components/PlayingCard";
import { SequixLogo } from "@/components/SequixLogo";
import { apiFetch } from "@/lib/api";
import { disconnectSocket, reconnectSocket } from "@/lib/socket";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    disconnectSocket();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      reconnectSocket();
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4">
      {/* Decorative fanned cards behind tabletop panel */}
      <div className="pointer-events-none mb-6 flex items-center justify-center gap-3 opacity-90">
        <div className="-rotate-12 transform">
          <PlayingCard card="AS" variant="hand" disabled />
        </div>
        <div className="-translate-y-2 transform">
          <PlayingCard card="JD" variant="hand" disabled />
        </div>
        <div className="rotate-12 transform">
          <PlayingCard card="KH" variant="hand" disabled />
        </div>
      </div>

      <div className="wood-panel w-full max-w-md rounded-2xl p-7 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <SequixLogo size="lg" />
          <p className="mt-3 text-sm text-amber-100/75">
            Toma asiento en la mesa y reta a tus amigos en tiempo real
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold-bright/90">
              Usuario o Correo
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-xl border border-gold/30 bg-felt-deep/90 px-3.5 py-2.5 text-amber-50 placeholder-amber-200/35 focus:border-gold-bright focus:outline-none"
              placeholder="tu_usuario"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold-bright/90">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gold/30 bg-felt-deep/90 px-3.5 py-2.5 text-amber-50 placeholder-amber-200/35 focus:border-gold-bright focus:outline-none"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-b from-gold-bright to-gold px-4 py-3 font-display text-sm font-extrabold uppercase tracking-widest text-wood-dark shadow-lg transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Entrando a la mesa..." : "Entrar a la Mesa"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-amber-100/70">
          ¿Primera vez en Sequix?{" "}
          <Link href="/register" className="font-semibold text-gold-bright hover:underline">
            Crea tu cuenta aquí
          </Link>
        </p>
      </div>
    </main>
  );
}
