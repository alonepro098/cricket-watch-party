"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogIn, ArrowRight, ShieldCheck, User } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [guestName, setGuestName] = useState("");
  const [error, setError] = useState("");
  const [isEmailNotConfirmed, setIsEmailNotConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsEmailNotConfirmed(false);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        if (data.isEmailNotConfirmed || (data.error && data.error.includes("Email not confirmed"))) {
          setIsEmailNotConfirmed(true);
        }
        setLoading(false);
        return;
      }

      if (data.user.role === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("An unexpected error occurred");
      setLoading(false);
    }
  };

  const handleGuestJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestLoading(true);

    try {
      const res = await fetch("/api/auth/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: guestName }),
      });

      if (res.ok) {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Failed to create guest session");
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-gray-800 p-6 sm:p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-green-500 text-2xl shadow-lg mb-3">
            🏏
          </div>
          <h1 className="text-2xl font-bold text-white">Sign In to Watch Party</h1>
          <p className="text-xs text-gray-400 mt-1">Join with your account or continue instantly as guest</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-950/60 border border-red-800 p-3.5 text-xs text-red-200 space-y-2">
            <div className="font-semibold">{error}</div>
            {isEmailNotConfirmed && (
              <div className="bg-black/40 p-2.5 rounded-lg border border-red-900/40 text-[11px] text-gray-300 space-y-1.5">
                <p className="font-bold text-amber-300">Supabase Fix:</p>
                <p>1. Open Supabase Dashboard → <strong>Authentication</strong> → <strong>Sign In / Providers</strong> → <strong>Email</strong></p>
                <p>2. Toggle <strong>&quot;Confirm email&quot;</strong> to <strong>OFF</strong>.</p>
                <p>3. Or run SQL: <code className="bg-gray-900 px-1 py-0.5 rounded text-amber-400 font-mono text-[10px]">UPDATE auth.users SET email_confirmed_at = NOW();</code></p>
              </div>
            )}
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">Email Address</label>
            <input
              type="email"
              required
              placeholder="you@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1">Password</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 py-2.5 text-xs font-bold text-white shadow hover:from-emerald-500 hover:to-green-500 transition-all disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? "Signing in..." : "Sign In"}</span>
          </button>
        </form>

        <div className="flex items-center gap-3 my-6">
          <div className="flex-1 h-px bg-gray-800" />
          <span className="text-[11px] uppercase tracking-wider text-gray-500 font-bold">Or Instant Guest</span>
          <div className="flex-1 h-px bg-gray-800" />
        </div>

        {/* Instant Guest Join */}
        <form onSubmit={handleGuestJoin} className="space-y-3">
          <div>
            <input
              type="text"
              placeholder="Your nickname (e.g. ViratFan7)"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="w-full rounded-xl bg-gray-950/80 border border-gray-800 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={guestLoading}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 py-2.5 text-xs font-semibold text-gray-200 transition-colors"
          >
            <User className="h-3.5 w-3.5 text-emerald-400" />
            <span>{guestLoading ? "Connecting..." : "Continue as Guest (No Password)"}</span>
          </button>
        </form>

        <div className="text-center mt-6 text-xs text-gray-400">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-emerald-400 font-semibold hover:underline">
            Sign Up
          </Link>
        </div>
      </div>
    </div>
  );
}

