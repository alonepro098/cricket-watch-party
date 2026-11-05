"use client";

import React, { useEffect, useState, useRef, use, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Socket } from "socket.io-client";
import { getSocket } from "@/lib/socket-client";
import { useWebRTC } from "@/lib/useWebRTC";
import { VideoPlayer } from "@/components/VideoPlayer";
import { ChatPanel } from "@/components/ChatPanel";
import { ParticipantGrid } from "@/components/ParticipantGrid";
import { FloatingReactions } from "@/components/FloatingReactions";
import { HostControlsModal } from "@/components/HostControlsModal";
import { RoomData, ChatMessage, FloatingReaction } from "@/lib/types";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Radio,
  Settings,
  Copy,
  Check,
  DoorOpen,
  Lock,
  Unlock,
  AlertCircle,
  MessageSquare,
  Wifi,
  X,
  Home,
  Plus,
  RefreshCw,
  SearchX,
} from "lucide-react";

interface PageProps {
  params: Promise<{ code: string }> | { code: string };
}

// User-friendly Room Not Found Component
function RoomNotFoundState({
  code,
  errorMessage,
  onRetry,
}: {
  code: string;
  errorMessage?: string | null;
  onRetry?: () => void;
}) {
  const router = useRouter();

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto select-none">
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

export default function RoomPage({ params }: PageProps) {
  const router = useRouter();
  const routeParams = useParams();

  // In Next.js 15, params is a Promise. Handle React.use(params) with fallback to useParams()
  let codeFromParams = "";
  if (params) {
    if (typeof (params as any)?.then === "function") {
      try {
        const unwrapped = use(params as Promise<{ code: string }>);
        codeFromParams = unwrapped?.code || "";
      } catch {
        codeFromParams = "";
      }
    } else {
      codeFromParams = (params as { code: string })?.code || "";
    }
  }

  const rawCode = codeFromParams || (routeParams?.code as string) || "";
  const code = decodeURIComponent(rawCode).trim().toUpperCase();

  // Diagnostics: Log URL code and room state
  console.log("url code:", code);

  // Room state
  const [room, setRoom] = useState<RoomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Auth / User state
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; role: string; isGuest?: boolean } | null>(
    null
  );
  const [guestPromptOpen, setGuestPromptOpen] = useState(false);
  const [guestNickname, setGuestNickname] = useState("");
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [roomPasswordInput, setRoomPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Real-time Socket & Session state
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [viewerCount, setViewerCount] = useState(1);
  const [participants, setParticipants] = useState<
    Array<{ socketId: string; name: string; isHost: boolean; hasAudio: boolean; hasVideo: boolean }>
  >([]);
  const [isHost, setIsHost] = useState(false);

  // Chat & Reactions
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);

  // Modals & Panels
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const clientIdRef = useRef<string>("client_" + Math.random().toString(36).substring(2, 9));
  const seenReactionsRef = useRef<Set<string>>(new Set());

  // WebRTC hook
  const {
    localStream,
    remoteStreams,
    isVoiceActive,
    isMicMuted,
    isCameraActive,
    pushToTalkEnabled,
    mediaPermissionError,
    joinVoiceChannel,
    toggleMic,
    toggleCamera,
    leaveMedia,
    setPushToTalkEnabled,
    clearPermissionError,
  } = useWebRTC(socket, room?.id || "", room?.allowCamera ?? true);

  // 1. Initial Room & User Fetch
  const loadData = useCallback(async () => {
    if (!code) {
      setRoomError("Room code is missing from URL.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setRoomError(null);

    console.log("url code:", code);

    try {
      const authRes = await fetch("/api/auth/me");
      const authData = await authRes.json();
      let user = authData.authenticated ? authData.user : null;

      const roomRes = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
      const roomData = await roomRes.json();

      console.log("room:", roomData?.room ? { id: roomData.room.id, title: roomData.room.title, code: roomData.room.inviteCode } : null);

      if (!roomRes.ok || !roomData.room) {
        setRoomError(roomData.error || `Room "${code}" not found or has expired.`);
        setLoading(false);
        return;
      }

      if (roomData.room.hasPassword && !roomData.isHost) {
        setPasswordRequired(true);
      }

      setRoom(roomData.room);
      setIsHost(roomData.isHost);
      if (roomData.messages) setMessages(roomData.messages);

      if (!user) {
        setGuestPromptOpen(true);
      } else {
        setCurrentUser(user);
      }
    } catch (err) {
      console.error("Failed to load room details:", err);
      setRoomError("Unable to reach the room server. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 2. Initialize Socket connection
  useEffect(() => {
    if (!room || !currentUser || passwordRequired) return;

    let s: Socket | null = null;
    try {
      s = getSocket();
      setSocket(s);

      if (!s.connected) {
        s.connect();
      }

      s.on("connect", () => {
        setIsConnected(true);
        s?.emit("room:join", {
          roomId: room.id,
          userId: currentUser.id,
          name: currentUser.name,
          isHost: isHost || currentUser.role === "ADMIN",
        });
      });

      s.on("disconnect", () => {
        setIsConnected(false);
      });

      s.on("presence:update", (data: { viewerCount: number; participants: any[] }) => {
        setViewerCount(data.viewerCount);
        setParticipants(data.participants);
      });

      s.on("chat:message", (msg: ChatMessage) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      });

      s.on("chat:typing", (data: { socketId: string; name: string; isTyping: boolean }) => {
        setTypingUsers((prev) => {
          if (data.isTyping) {
            return prev.includes(data.name) ? prev : [...prev, data.name];
          } else {
            return prev.filter((n) => n !== data.name);
          }
        });
      });

      s.on("reaction:receive", (rx: FloatingReaction) => {
        setFloatingReactions((prev) => [...prev, rx]);
        setTimeout(() => {
          setFloatingReactions((prev) => prev.filter((r) => r.id !== rx.id));
        }, 3000);
      });

      s.on("room:stream_change", (data: { streamUrl: string; streamType: string }) => {
        setRoom((prev) => (prev ? { ...prev, streamUrl: data.streamUrl, streamType: data.streamType } : prev));
      });

      s.on("room:status_change", (data: { isLocked: boolean }) => {
        setRoom((prev) => (prev ? { ...prev, isLocked: data.isLocked } : prev));
      });

      s.on("room:camera_permission_change", (data: { allowCamera: boolean }) => {
        setRoom((prev) => (prev ? { ...prev, allowCamera: data.allowCamera } : prev));
        if (!data.allowCamera && isCameraActive) {
          toggleCamera();
        }
      });

      s.on("host:kicked", (data: { message: string }) => {
        alert(data.message || "You have been removed from the room.");
        router.push("/");
      });

      s.on("host:transferred", (data: { newHostSocketId: string; newHostName: string }) => {
        if (s?.id === data.newHostSocketId) {
          setIsHost(true);
        }
      });
    } catch (err) {
      console.warn("Socket.IO client init fallback:", err);
    }

    return () => {
      if (s) {
        s.off("connect");
        s.off("disconnect");
        s.off("presence:update");
        s.off("chat:message");
        s.off("chat:typing");
        s.off("reaction:receive");
        s.off("room:stream_change");
        s.off("room:status_change");
        s.off("room:camera_permission_change");
        s.off("host:kicked");
        s.off("host:transferred");
      }
    };
  }, [room, currentUser, passwordRequired, isHost, isCameraActive, toggleCamera, router]);

  // 3. Fallback Cloud Polling (Vercel Serverless Sync)
  useEffect(() => {
    if (!room || !currentUser || passwordRequired || !code) return;

    fetch(`/api/rooms/${encodeURIComponent(code)}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: clientIdRef.current,
        name: currentUser.name,
        isHost,
        hasAudio: isVoiceActive && !isMicMuted,
        hasVideo: isCameraActive,
      }),
    }).catch(() => {});

    const pollInterval = setInterval(async () => {
      try {
        await fetch(`/api/rooms/${encodeURIComponent(code)}/presence`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: clientIdRef.current,
            name: currentUser.name,
            isHost,
            hasAudio: isVoiceActive && !isMicMuted,
            hasVideo: isCameraActive,
          }),
        });

        const pRes = await fetch(`/api/rooms/${encodeURIComponent(code)}/presence`);
        if (pRes.ok) {
          const pData = await pRes.json();
          if (pData.viewerCount) setViewerCount(pData.viewerCount);
          if (pData.participants && (!isConnected || participants.length === 0)) {
            setParticipants(pData.participants);
          }
          if (pData.roomStatus) {
            setRoom((prev) =>
              prev
                ? {
                    ...prev,
                    isLocked: pData.roomStatus.isLocked,
                    allowCamera: pData.roomStatus.allowCamera,
                    streamUrl: pData.roomStatus.streamUrl,
                    streamType: pData.roomStatus.streamType,
                  }
                : prev
            );
          }
          if (pData.reactions && Array.isArray(pData.reactions)) {
            pData.reactions.forEach((rx: FloatingReaction) => {
              if (!seenReactionsRef.current.has(rx.id)) {
                seenReactionsRef.current.add(rx.id);
                setFloatingReactions((prev) => [...prev, rx]);
                setTimeout(() => {
                  setFloatingReactions((prev) => prev.filter((r) => r.id !== rx.id));
                }, 3000);
              }
            });
          }
        }

        if (!isConnected) {
          const msgsRes = await fetch(`/api/rooms/${encodeURIComponent(code)}/messages`);
          if (msgsRes.ok) {
            const data = await msgsRes.json();
            if (data.messages && Array.isArray(data.messages)) {
              setMessages((prev) => {
                const existingMap = new Map(prev.map((m) => [m.id, m]));
                let hasChanges = false;
                data.messages.forEach((m: ChatMessage) => {
                  if (!existingMap.has(m.id)) {
                    existingMap.set(m.id, m);
                    hasChanges = true;
                  }
                });
                return hasChanges ? Array.from(existingMap.values()) : prev;
              });
            }
          }
        }
      } catch (e) {
        // Silent recovery
      }
    }, 2000);

    return () => clearInterval(pollInterval);
  }, [room, currentUser, passwordRequired, code, isConnected, isHost, isVoiceActive, isMicMuted, isCameraActive, participants.length]);

  // Handle Guest Nickname Submission
  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestNickname.trim()) return;

    try {
      const res = await fetch("/api/auth/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: guestNickname.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setCurrentUser(data.user);
        setGuestPromptOpen(false);
      }
    } catch {
      alert("Failed to join as guest");
    }
  };

  // Handle Room Password Unlock
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: roomPasswordInput }),
      });
      const data = await res.json();
      if (res.ok && data.verified) {
        setPasswordRequired(false);
      } else {
        setPasswordError(data.error || "Incorrect password");
      }
    } catch {
      setPasswordError("Password check failed");
    }
  };

  // Actions
  const handleSendMessage = async (content: string) => {
    if (!room || !currentUser || !content.trim()) return;

    const tempId = "msg_local_" + Date.now();
    const newMsg: ChatMessage = {
      id: tempId,
      roomId: room.id,
      senderName: currentUser.name,
      userId: currentUser.id,
      content: content.trim(),
      createdAt: new Date().toISOString(),
      isHost: isHost || currentUser.role === "ADMIN",
    };

    setMessages((prev) => [...prev, newMsg]);

    if (socket && isConnected) {
      socket.emit("chat:send", {
        roomId: room.id,
        content: content.trim(),
        senderName: currentUser.name,
        userId: currentUser.id,
      });
    }

    try {
      await fetch(`/api/rooms/${encodeURIComponent(code)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          senderName: currentUser.name,
          userId: currentUser.id,
        }),
      });
    } catch (e) {
      console.warn("Message sync note:", e);
    }
  };

  const handleSendReaction = (emoji: string) => {
    if (!room || !currentUser) return;

    const xPosition = Math.floor(Math.random() * 80) + 10;
    const localId = "rx_local_" + Date.now();
    const localRx: FloatingReaction = {
      id: localId,
      emoji,
      senderName: currentUser.name,
      xPosition,
    };
    seenReactionsRef.current.add(localId);
    setFloatingReactions((prev) => [...prev, localRx]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== localId));
    }, 3000);

    if (socket && isConnected) {
      socket.emit("reaction:send", {
        roomId: room.id,
        emoji,
        senderName: currentUser.name,
      });
    }

    fetch(`/api/rooms/${encodeURIComponent(code)}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: clientIdRef.current,
        name: currentUser.name,
        reactionEmoji: emoji,
      }),
    }).catch(() => {});
  };

  const handleTyping = (isTyping: boolean) => {
    if (socket && isConnected && room && currentUser) {
      socket.emit("chat:typing", {
        roomId: room.id,
        name: currentUser.name,
        isTyping,
      });
    }
  };

  const copyInviteLink = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Host Action handlers
  const handleLockToggle = async (lock: boolean) => {
    if (!room) return;
    setRoom((prev) => (prev ? { ...prev, isLocked: lock } : prev));
    if (socket && isConnected) {
      socket.emit("host:action", { action: "lock_room", roomId: room.id, value: lock });
    }
    try {
      await fetch(`/api/admin/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLocked: lock }),
      });
    } catch {}
  };

  const handleCameraPermissionToggle = async (allow: boolean) => {
    if (!room) return;
    setRoom((prev) => (prev ? { ...prev, allowCamera: allow } : prev));
    if (socket && isConnected) {
      socket.emit("host:action", { action: "toggle_camera_permission", roomId: room.id, value: allow });
    }
    try {
      await fetch(`/api/admin/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowCamera: allow }),
      });
    } catch {}
  };

  const handleMuteAll = () => {
    if (socket && isConnected && room) {
      socket.emit("host:action", { action: "mute_all", roomId: room.id });
    }
  };

  const handleKickUser = (targetSocketId: string) => {
    if (socket && isConnected && room) {
      socket.emit("host:action", { action: "kick_user", roomId: room.id, targetSocketId });
    }
  };

  const handleTransferHost = (targetSocketId: string) => {
    if (socket && isConnected && room) {
      socket.emit("host:action", { action: "transfer_host", roomId: room.id, targetSocketId });
    }
  };

  const handleChangeStream = async (streamUrl: string, streamType: string) => {
    if (!room) return;
    setRoom((prev) => (prev ? { ...prev, streamUrl, streamType } : prev));
    if (socket && isConnected) {
      socket.emit("host:action", {
        action: "change_stream",
        roomId: room.id,
        value: { streamUrl, streamType },
      });
    }
    try {
      await fetch(`/api/admin/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streamUrl, streamType }),
      });
    } catch {}
  };

  // Loading State
  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-950 border border-emerald-800 shadow-xl mb-4">
          <span className="text-3xl animate-bounce">🏏</span>
        </div>
        <h2 className="text-lg font-bold text-white mb-1">Entering Cricket Stadium...</h2>
        <p className="text-xs text-gray-400">Looking up match room {code || ""}</p>
      </div>
    );
  }

  // Error State: Room not found or locked (User-Friendly Component)
  if (roomError || !room) {
    return (
      <RoomNotFoundState
        code={code}
        errorMessage={roomError}
        onRetry={loadData}
      />
    );
  }

  // Password Wall
  if (passwordRequired) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-gray-800 p-6 sm:p-8 shadow-2xl text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mb-4">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Private Watch Party</h2>
          <p className="text-xs text-gray-400 mb-5">
            This match room is password protected by the host. Please enter the room password to join.
          </p>

          {passwordError && (
            <div className="mb-4 rounded-xl bg-red-950/60 border border-red-800 p-2.5 text-xs text-red-200">
              {passwordError}
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <input
              type="password"
              required
              placeholder="Enter Room Password"
              value={roomPasswordInput}
              onChange={(e) => setRoomPasswordInput(e.target.value)}
              className="w-full rounded-xl bg-gray-950 border border-gray-700 px-4 py-3 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 text-center tracking-wider"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-xs font-bold text-white shadow transition-colors"
            >
              Enter Match Room
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Room Locked Wall
  if (room.isLocked && !isHost) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-950/40 border border-amber-800 text-3xl mb-4">
          🔒
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Room is Currently Locked</h2>
        <p className="text-xs text-gray-400 mb-6 leading-relaxed">
          The host has temporarily locked this match room. New viewers cannot join until the room is unlocked.
        </p>
        <button
          onClick={() => router.push("/")}
          className="rounded-xl bg-gray-800 hover:bg-gray-700 px-4 py-2 text-xs font-semibold text-gray-200 transition-colors"
        >
          Go Back Home
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] overflow-hidden">
      {/* Top Match Bar */}
      <div className="flex items-center justify-between px-3 sm:px-6 py-2.5 bg-[#0d131f] border-b border-gray-800">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 rounded-full bg-emerald-950 border border-emerald-700/50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
            <Radio className="h-3 w-3 text-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">LIVE WATCH PARTY</span>
            <span className="sm:hidden">LIVE</span>
          </div>

          <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-[140px] sm:max-w-md">
            {room.title}
          </h1>

          <span className="hidden sm:inline-block rounded bg-gray-900 border border-gray-800 px-2 py-0.5 text-[10px] font-mono text-gray-400">
            {room.inviteCode}
          </span>
        </div>

        {/* Action Controls & Host Badge */}
        <div className="flex items-center gap-2">
          {/* Connection Indicator */}
          <div
            className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg border border-emerald-800/40 bg-emerald-950/30 text-emerald-400"
            title="Real-time synced"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="hidden md:inline font-semibold">
              {isConnected ? "Live (WebSocket)" : "Live (Cloud Sync)"}
            </span>
          </div>

          {/* Share / Copy invite link */}
          <button
            onClick={copyInviteLink}
            className="flex items-center gap-1.5 rounded-lg bg-gray-900 border border-gray-800 hover:border-gray-700 px-2.5 py-1.5 text-xs font-medium text-gray-200 transition-colors"
            title="Copy watch party invite link"
          >
            {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-gray-400" />}
            <span className="hidden sm:inline">{isCopied ? "Link Copied!" : "Invite Friends"}</span>
          </button>

          {/* Host Controls Trigger */}
          {isHost && (
            <button
              onClick={() => setIsHostModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Host Controls</span>
            </button>
          )}

          {/* Mobile Chat Drawer Toggle */}
          <button
            onClick={() => setMobileChatOpen(!mobileChatOpen)}
            className="flex lg:hidden items-center gap-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-white transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Chat ({messages.length})</span>
          </button>
        </div>
      </div>

      {/* Permission Error Banner */}
      {mediaPermissionError && (
        <div className="flex items-center justify-between px-4 py-2 bg-amber-950/80 border-b border-amber-800/80 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0" />
            <span>{mediaPermissionError}</span>
          </div>
          <button
            onClick={clearPermissionError}
            className="text-amber-400 hover:text-white text-xs font-bold px-2 py-0.5 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace (Video + Voice + Chat) */}
      <div className="flex-1 flex overflow-hidden p-2 sm:p-3 gap-3 relative">
        {/* Floating Reactions Overlay */}
        <FloatingReactions reactions={floatingReactions} />

        {/* Main Left Stage (Video Stream + WebRTC Participant Grid + Controls) */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {/* Main Video Stream Player */}
          <div className="flex-1 min-h-0 relative">
            <VideoPlayer
              streamUrl={room.streamUrl}
              streamType={room.streamType}
              title={room.title}
              teams={room.teams}
              viewerCount={viewerCount}
            />
          </div>

          {/* Participant Audio / Video Grid */}
          <div className="flex-shrink-0 mt-2 bg-[#0c111c] border border-gray-800/80 rounded-xl px-2 py-1">
            <ParticipantGrid
              participants={participants}
              remoteStreams={remoteStreams}
              localStream={localStream}
              localSocketId={socket?.id || clientIdRef.current}
              currentUserName={currentUser?.name || "Viewer"}
              isLocalHost={isHost}
              isLocalVoiceActive={isVoiceActive}
              isLocalMicMuted={isMicMuted}
              isLocalCameraActive={isCameraActive}
            />
          </div>

          {/* Voice & Camera Action Toolbar */}
          <div className="flex-shrink-0 mt-2 flex items-center justify-between p-2.5 bg-[#0f172a] border border-gray-800 rounded-xl text-xs">
            <div className="flex items-center gap-2">
              {!isVoiceActive ? (
                <button
                  onClick={joinVoiceChannel}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-bold text-white shadow transition-colors"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Join Voice</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={toggleMic}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                      isMicMuted
                        ? "bg-red-950 border border-red-800 text-red-300 hover:bg-red-900"
                        : "bg-emerald-950 border border-emerald-700 text-emerald-300 hover:bg-emerald-900"
                    }`}
                  >
                    {isMicMuted ? <MicOff className="h-3.5 w-3.5 text-red-400" /> : <Mic className="h-3.5 w-3.5 text-emerald-400" />}
                    <span>{isMicMuted ? "Unmute Mic" : "Mute Mic"}</span>
                  </button>

                  <button
                    onClick={leaveMedia}
                    className="flex items-center gap-1 rounded-lg bg-gray-800 hover:bg-gray-700 px-2.5 py-1.5 text-gray-300 transition-colors"
                  >
                    <span>Leave Voice</span>
                  </button>
                </div>
              )}

              {isVoiceActive && (
                <label className="hidden sm:flex items-center gap-1.5 ml-2 text-[11px] text-gray-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pushToTalkEnabled}
                    onChange={(e) => setPushToTalkEnabled(e.target.checked)}
                    className="rounded bg-gray-900 border-gray-700 text-emerald-500 focus:ring-0"
                  />
                  <span>Push-to-Talk (Hold Space)</span>
                </label>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleCamera}
                disabled={!room.allowCamera}
                title={!room.allowCamera ? "Host has disabled camera" : "Toggle camera on/off (optional)"}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  isCameraActive
                    ? "bg-emerald-600 text-white"
                    : "bg-gray-800 hover:bg-gray-700 text-gray-300"
                }`}
              >
                {isCameraActive ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                <span>{isCameraActive ? "Camera ON" : "Share Camera"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Desktop Chat Sidebar */}
        <div className="hidden lg:flex w-80 xl:w-96 flex-col h-full">
          <ChatPanel
            messages={messages}
            currentUserId={currentUser?.id}
            currentUserName={currentUser?.name || "Viewer"}
            isHost={isHost}
            onSendMessage={handleSendMessage}
            onSendReaction={handleSendReaction}
            onTyping={handleTyping}
            typingUsers={typingUsers}
          />
        </div>

        {/* Mobile Chat Slide-over Drawer */}
        {mobileChatOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/60 backdrop-blur-sm">
            <div className="w-full h-[75vh] rounded-t-2xl bg-[#0d131f] border-t border-gray-700 shadow-2xl flex flex-col overflow-hidden">
              <div className="flex items-center justify-between p-3 bg-gray-900 border-b border-gray-800">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <MessageSquare className="h-4 w-4 text-emerald-400" />
                  <span>Live Match Chat</span>
                </span>
                <button
                  onClick={() => setMobileChatOpen(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-hidden">
                <ChatPanel
                  messages={messages}
                  currentUserId={currentUser?.id}
                  currentUserName={currentUser?.name || "Viewer"}
                  isHost={isHost}
                  onSendMessage={handleSendMessage}
                  onSendReaction={handleSendReaction}
                  onTyping={handleTyping}
                  typingUsers={typingUsers}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Guest Nickname Setup Modal */}
      {guestPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f172a] border border-gray-700 p-6 shadow-2xl text-center">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-green-500 text-2xl shadow-lg mb-3">
              🏏
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Join Watch Party</h3>
            <p className="text-xs text-gray-400 mb-5">
              Pick a nickname to jump into the room immediately — no account or signup needed!
            </p>

            <form onSubmit={handleGuestSubmit} className="space-y-4">
              <input
                type="text"
                required
                placeholder="Your Nickname (e.g. DhoniFan7)"
                value={guestNickname}
                onChange={(e) => setGuestNickname(e.target.value)}
                className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
              />

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 py-2.5 text-xs font-bold text-white shadow hover:from-emerald-500 hover:to-green-500 transition-all"
              >
                Join Room
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Host Controls Modal */}
      {isHost && (
        <HostControlsModal
          isOpen={isHostModalOpen}
          onClose={() => setIsHostModalOpen(false)}
          isLocked={room.isLocked}
          allowCamera={room.allowCamera}
          streamUrl={room.streamUrl || ""}
          streamType={room.streamType}
          participants={participants}
          currentSocketId={socket?.id || clientIdRef.current}
          onLockToggle={handleLockToggle}
          onCameraPermissionToggle={handleCameraPermissionToggle}
          onMuteAll={handleMuteAll}
          onKickUser={handleKickUser}
          onTransferHost={handleTransferHost}
          onChangeStream={handleChangeStream}
        />
      )}
    </div>
  );
}
