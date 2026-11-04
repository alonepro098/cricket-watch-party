"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Smile, MessageSquare, AlertCircle, Crown, Shield } from "lucide-react";
import { ChatMessage } from "@/lib/types";

interface ChatPanelProps {
  messages: ChatMessage[];
  currentUserId?: string;
  currentUserName: string;
  isHost?: boolean;
  onSendMessage: (content: string) => void;
  onSendReaction: (emoji: string) => void;
  onTyping: (isTyping: boolean) => void;
  typingUsers: string[];
}

const CRICKET_EMOJIS = [
  { emoji: "6️⃣", label: "SIX!" },
  { emoji: "4️⃣", label: "FOUR!" },
  { emoji: "🏏", label: "Shot!" },
  { emoji: "☝️", label: "OUT/Wicket!" },
  { emoji: "🥎", label: "Ball" },
  { emoji: "🔥", label: "Fire!" },
  { emoji: "👏", label: "Clap" },
  { emoji: "🏆", label: "Champions" },
];

export function ChatPanel({
  messages,
  currentUserId,
  currentUserName,
  isHost,
  onSendMessage,
  onSendReaction,
  onTyping,
  typingUsers,
}: ChatPanelProps) {
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);

    // Typing debounce
    onTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 1500);
  };

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    onSendMessage(inputText.trim());
    setInputText("");
    onTyping(false);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
  };

  return (
    <div className="flex flex-col h-full bg-[#0d131f] border-l border-gray-800 rounded-xl overflow-hidden">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#111827] border-b border-gray-800">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-gray-200">Live Match Chat</h3>
        </div>
        <span className="text-[11px] text-gray-400 font-medium">{messages.length} messages</span>
      </div>

      {/* Floating Reaction Bar */}
      <div className="flex items-center gap-1.5 px-3 py-2 bg-gray-900/60 border-b border-gray-800/60 overflow-x-auto scrollbar-none">
        <span className="text-[10px] uppercase font-bold text-gray-400 mr-1 flex-shrink-0">Reactions:</span>
        {CRICKET_EMOJIS.map((item) => (
          <button
            key={item.emoji}
            onClick={() => onSendReaction(item.emoji)}
            title={item.label}
            className="flex-shrink-0 text-base sm:text-lg hover:scale-125 active:scale-95 transition-transform px-1.5 py-0.5 rounded-lg bg-gray-800/80 hover:bg-gray-700/80 border border-gray-700/50"
          >
            {item.emoji}
          </button>
        ))}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 py-8">
            <span className="text-3xl mb-2">💬</span>
            <p className="text-xs font-medium text-gray-400">No messages yet</p>
            <p className="text-[11px] text-gray-500">Say hello or react with a cricket emoji to get the party started!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderName === currentUserName || (currentUserId && msg.userId === currentUserId);

            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className={`text-[11px] font-bold ${isMe ? "text-emerald-400" : "text-gray-300"}`}>
                    {msg.senderName}
                  </span>
                  {msg.isHost && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 py-0.2 text-[9px] font-bold text-amber-400 border border-amber-500/30">
                      <Crown className="h-2 w-2" />
                      <span>HOST</span>
                    </span>
                  )}
                  {isMe && (
                    <span className="text-[9px] bg-emerald-950 text-emerald-400 px-1 rounded border border-emerald-800/60">
                      YOU
                    </span>
                  )}
                  <span className="text-[10px] text-gray-500">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm break-words ${
                    isMe
                      ? "bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-tr-none shadow-emerald-950/20"
                      : "bg-[#1f293d] text-gray-100 rounded-tl-none border border-gray-700/60"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <div className="px-4 py-1.5 bg-gray-900/50 text-[11px] text-emerald-400 italic flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
          <span>
            {typingUsers.slice(0, 2).join(", ")}
            {typingUsers.length > 2 ? ` and ${typingUsers.length - 2} others` : ""}{" "}
            {typingUsers.length === 1 ? "is" : "are"} typing...
          </span>
        </div>
      )}

      {/* Message Input Bar */}
      <form onSubmit={handleSend} className="p-3 bg-[#111827] border-t border-gray-800 flex items-center gap-2">
        <input
          type="text"
          value={inputText}
          onChange={handleInputChange}
          placeholder="Cheer, predict or chat..."
          maxLength={500}
          className="flex-1 rounded-xl bg-gray-900/90 border border-gray-700/80 px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
        />

        <button
          type="submit"
          disabled={!inputText.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow disabled:opacity-40 disabled:cursor-not-allowed hover:from-emerald-500 hover:to-green-500 transition-all"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

