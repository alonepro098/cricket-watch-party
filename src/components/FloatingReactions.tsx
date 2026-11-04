"use client";

import { FloatingReaction } from "@/lib/types";

interface FloatingReactionsProps {
  reactions: FloatingReaction[];
}

export function FloatingReactions({ reactions }: FloatingReactionsProps) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
      {reactions.map((rx) => (
        <div
          key={rx.id}
          className="absolute bottom-12 animate-reaction flex flex-col items-center select-none"
          style={{ left: `${rx.xPosition}%` }}
        >
          <span className="text-3xl sm:text-4xl filter drop-shadow-lg">{rx.emoji}</span>
          <span className="text-[10px] bg-black/60 text-emerald-300 px-1.5 py-0.5 rounded-full font-bold backdrop-blur-sm mt-1 whitespace-nowrap">
            {rx.senderName}
          </span>
        </div>
      ))}
    </div>
  );
}

