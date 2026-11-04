"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldCheck, User as UserIcon, LogOut, Radio, Tv } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";

interface UserProfile {
  id: string;
  name: string;
  email?: string;
  role: "ADMIN" | "HOST" | "VIEWER";
  isGuest?: boolean;
}

export function Navbar() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-800 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 shadow-lg shadow-emerald-900/30 transition-transform group-hover:scale-105">
            <span className="text-xl">🏏</span>
            <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-500 ring-2 ring-[#090d16]">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-white text-lg group-hover:text-emerald-400 transition-colors">
                Cricket Watch Party
              </span>
              <span className="rounded bg-emerald-950/80 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-800/60 uppercase">
                Live
              </span>
            </div>
            <p className="text-[11px] text-gray-400 -mt-0.5 hidden sm:block">Watch live matches together with friends</p>
          </div>
        </Link>

        {/* Right Nav actions */}
        <div className="flex items-center gap-3">
          {/* Admin panel link */}
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                pathname === "/admin"
                  ? "border-amber-500/80 bg-amber-500/10 text-amber-300"
                  : "border-gray-800 bg-gray-900/80 text-gray-300 hover:border-amber-500/50 hover:text-amber-400"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              <span>Admin Panel</span>
            </Link>
          )}

          {!loading && user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2 rounded-lg bg-gray-900/90 border border-gray-800 px-3 py-1.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-800/80 text-xs font-semibold text-emerald-200">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-gray-200 max-w-[100px] sm:max-w-[140px] truncate">
                      {user.name}
                    </span>
                    {user.isGuest ? (
                      <span className="text-[10px] bg-gray-800 text-gray-400 px-1 rounded">Guest</span>
                    ) : (
                      <span className="text-[10px] bg-emerald-950 text-emerald-400 px-1 rounded border border-emerald-800">
                        {user.role}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                onClick={handleLogout}
                title="Log out"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-800 bg-gray-900 text-gray-400 hover:border-red-900/50 hover:bg-red-950/30 hover:text-red-400 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : !loading ? (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg border border-gray-800 bg-gray-900/80 px-3.5 py-1.5 text-xs font-medium text-gray-200 hover:bg-gray-800 hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-gradient-to-r from-emerald-600 to-green-600 px-3.5 py-1.5 text-xs font-medium text-white shadow hover:from-emerald-500 hover:to-green-500 transition-all"
              >
                Sign Up
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

