"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
      {/* Decorative fanned cards */}
      <div className="pointer-events-none -mb-4 flex items-center justify-center gap-2.5 z-0">
        <div className="card-ivory flex h-[74px] w-[54px] -rotate-12 translate-y-1.5 items-center justify-center rounded-xl text-lg font-extrabold text-slate-900 shadow-xl">
          A♠
        </div>
        <div className="card-ivory flex h-[74px] w-[54px] -translate-y-1 items-center justify-center rounded-xl border-2 border-sky-400 text-lg font-extrabold text-[#e11d48] shadow-xl">
          J♦
        </div>
        <div className="card-ivory flex h-[74px] w-[54px] rotate-12 translate-y-1.5 items-center justify-center rounded-xl text-lg font-extrabold text-[#e11d48] shadow-xl">
          K♥
        </div>
      </div>

      <div className="glass-panel relative z-10 w-full max-w-[410px] rounded-2xl p-7">
        <div className="mb-5 text-center">
          <SequixLogo size="lg" />
          <p className="mt-1.5 text-sm text-slate-400">Juega Sequence online con tus amigos</p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-sky-300/15 bg-navy-deep/75 p-1">
          <span className="rounded-lg border border-sky-400/40 bg-gradient-to-r from-sky-400/20 to-indigo-400/25 py-2 text-center text-xs font-bold text-white">
            Iniciar Sesión
          </span>
          <Link
            href="/register"
            className="rounded-lg py-2 text-center text-xs font-bold text-slate-400 transition hover:text-white"
          >
            Crear Cuenta
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-950/60 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="w-full rounded-xl border border-slate-400/20 bg-navy-deep/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
            placeholder="Usuario o correo"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-400/20 bg-navy-deep/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
            placeholder="Contraseña"
          />
          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full rounded-xl bg-gradient-to-r from-sky-400 to-indigo-600 py-3 text-sm font-bold text-white shadow-[0_6px_18px_rgba(56,189,248,0.28)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}
