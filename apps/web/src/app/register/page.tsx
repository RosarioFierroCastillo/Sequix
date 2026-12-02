"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SequixLogo } from "@/components/SequixLogo";
import { apiFetch } from "@/lib/api";
import { disconnectSocket, reconnectSocket } from "@/lib/socket";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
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
      await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, email, password }),
      });
      reconnectSocket();
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al registrarse");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="wood-panel w-full max-w-md rounded-2xl p-7 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <SequixLogo size="lg" />
          <p className="mt-3 text-sm text-amber-100/75">
            Registra tu perfil de jugador (100% Open Source)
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
              Nombre de Jugador
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-gold/30 bg-felt-deep/90 px-3.5 py-2.5 text-amber-50 placeholder-amber-200/35 focus:border-gold-bright focus:outline-none"
              placeholder="carlos_dev"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold-bright/90">
              Correo
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-gold/30 bg-felt-deep/90 px-3.5 py-2.5 text-amber-50 placeholder-amber-200/35 focus:border-gold-bright focus:outline-none"
              placeholder="carlos@ejemplo.com"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold-bright/90">
              Contraseña (mín. 8 caracteres)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gold/30 bg-felt-deep/90 px-3.5 py-2.5 text-amber-50 placeholder-amber-200/35 focus:border-gold-bright focus:outline-none"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-3 font-display text-sm font-extrabold uppercase tracking-widest text-white shadow-lg transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Creando perfil..." : "Crear Cuenta y Jugar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-amber-100/70">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-semibold text-gold-bright hover:underline">
            Inicia sesión
          </Link>
        </p>
      </div>
    </main>
  );
}
