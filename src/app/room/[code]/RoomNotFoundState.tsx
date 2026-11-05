"use client";

import React from "react";
import Link from "next/link";
import { SearchX, Home, RefreshCw } from "lucide-react";

export function RoomNotFoundState({
  code,
  errorMessage,
  onRetry,
}: {
  code: string;
  errorMessage?: string | null;
  onRetry?: () => void;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto select-none min-h-[60vh]">
      <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-red-950/40 border border-red-800/80 shadow-2xl mb-6">
        <span className="text-4xl">🏏</span>
        <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white text-xs font-bold ring-4 ring-[#090d16]">
          !
        </span>
      </div>

      <div className="inline-flex items-center gap-2 rounded-full bg-red-950/60 border border-red-800/60 px-3.5 py-1 text-xs font-semibold text-red-300 mb-3">
        <SearchX className="h-3.5 w-3.5" />
        <span>Room Not Found</span>
      </div>

      <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2 tracking-tight">
        Match Room Unavailable
      </h2>

      <p className="text-xs sm:text-sm text-gray-400 mb-3 leading-relaxed">
        {errorMessage || "We couldn't locate any active cricket watch party matching this invite code."}
      </p>

      {code && (
        <div className="mb-6 rounded-xl bg-gray-900 border border-gray-800 px-4 py-2 inline-flex items-center gap-2">
          <span className="text-xs text-gray-500">Searched Code:</span>
          <span className="font-mono font-bold text-sm text-amber-400 uppercase tracking-wider">
            {code}
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-3 w-full justify-center">
        <Link
          href="/"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-950/40 hover:from-emerald-500 hover:to-green-500 transition-all active:scale-95"
        >
          <Home className="h-4 w-4" />
          <span>Return to Match Lobby</span>
        </Link>

        {onRetry && (
          <button
            onClick={onRetry}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 px-5 py-3 text-xs font-semibold text-gray-200 transition-colors"
          >
            <RefreshCw className="h-4 w-4 text-emerald-400" />
            <span>Try Again</span>
          </button>
        )}
      </div>

      <p className="text-[11px] text-gray-500 mt-6">
        Tip: Double check if the invite code was typed correctly or ask the party host for a fresh link.
      </p>
    </div>
  );
}

