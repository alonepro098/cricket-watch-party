"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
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
  AlertCircle,
  MessageSquare,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";

interface RoomClientProps {
  initialRoom: RoomData;
  code: string;
  initialUser?: { id: string; name: string; role: string; isGuest?: boolean } | null;
}

export default function RoomClient({ initialRoom, code, initialUser = null }: RoomClientProps) {
  const router = useRouter();

  const [room, setRoom] = useState<RoomData>(initialRoom);

  // Auth / User state
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; role: string; isGuest?: boolean } | null>(
    initialUser
  );
  const [guestPromptOpen, setGuestPromptOpen] = useState(false);
  const [guestNickname, setGuestNickname] = useState("");
  const [passwordRequired, setPasswordRequired] = useState(initialRoom.hasPassword ?? false);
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
  const [rateLimitNotice, setRateLimitNotice] = useState<string | null>(null);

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
  } = useWebRTC(socket, room?.id || initialRoom.id, room?.allowCamera ?? initialRoom.allowCamera ?? true);

  // Initial Auth & Session Fetch
  const loadUserAndRoom = useCallback(async () => {
    try {
      const authRes = await fetch("/api/auth/me");
      const authData = await authRes.json();
      const user = authData.authenticated ? authData.user : null;

      const roomRes = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
      if (roomRes.ok) {
        const roomData = await roomRes.json();
        if (roomData.room) {
          setRoom(roomData.room);
          setIsHost(Boolean(roomData.isHost));
          if (roomData.messages) setMessages(roomData.messages);
          if (roomData.room.hasPassword && !roomData.isHost) {
            setPasswordRequired(true);
          } else {
            setPasswordRequired(false);
          }
        }
      }

      if (!user) {
        setGuestPromptOpen(true);
      } else {
        setCurrentUser(user);
      }
    } catch (err) {
      console.warn("Client sync fallback:", err);
      setGuestPromptOpen(true);
    }
  }, [code]);

  useEffect(() => {
    loadUserAndRoom();
  }, [loadUserAndRoom]);

  // Initialize Socket connection (aligned event names with server.ts)
  useEffect(() => {
    if (!room?.id || !currentUser || passwordRequired) return;

    const s = getSocket();
    setSocket(s);
    if (!s.connected) {
      s.connect();
    }

    const onConnect = () => {
      setIsConnected(true);
      s.emit("room:join", {
        roomId: room.id,
        userId: currentUser.isGuest ? undefined : currentUser.id,
        name: currentUser.name,
        isHost,
      });
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    const onPresenceUpdate = (data: { viewerCount?: number; participants?: any[] }) => {
      if (data.viewerCount !== undefined) setViewerCount(data.viewerCount);
      if (data.participants) setParticipants(data.participants);
    };

    const onChatMessage = (msg: ChatMessage) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    };

    const onReactionReceive = (reaction: FloatingReaction) => {
      setFloatingReactions((prev) => [...prev, reaction]);
    };

    const onChatTyping = ({ name, isTyping }: { name: string; isTyping: boolean }) => {
      setTypingUsers((prev) =>
        isTyping ? (prev.includes(name) ? prev : [...prev, name]) : prev.filter((u) => u !== name)
      );
    };

    const onChatRateLimit = ({ message }: { message: string }) => {
      setRateLimitNotice(message || "Slow down! You're sending messages too fast.");
      setTimeout(() => setRateLimitNotice(null), 3000);
    };

    const onRoomStatusChange = ({ isLocked }: { isLocked: boolean }) => {
      setRoom((prev) => ({ ...prev, isLocked }));
    };

    const onCameraPermissionChange = ({ allowCamera }: { allowCamera: boolean }) => {
      setRoom((prev) => ({ ...prev, allowCamera }));
    };

    const onStreamChange = ({ streamUrl, streamType }: { streamUrl: string; streamType: string }) => {
      setRoom((prev) => ({ ...prev, streamUrl, streamType }));
    };

    const onHostTransferred = ({ newHostSocketId }: { newHostSocketId: string }) => {
      setIsHost(s.id === newHostSocketId);
    };

    const onHostKicked = ({ message }: { message?: string }) => {
      alert(message || "You have been removed from this room by the host.");
      leaveMedia();
      router.push("/");
    };

    const onHostError = ({ message }: { message?: string }) => {
      if (message) alert(message);
    };

    const onMediaStatusChange = ({
      socketId,
      hasAudio,
      hasVideo,
    }: {
      socketId: string;
      hasAudio: boolean;
      hasVideo: boolean;
    }) => {
      setParticipants((prev) =>
        prev.map((p) => (p.socketId === socketId ? { ...p, hasAudio, hasVideo } : p))
      );
    };

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("presence:update", onPresenceUpdate);
    s.on("chat:message", onChatMessage);
    s.on("reaction:receive", onReactionReceive);
    s.on("chat:typing", onChatTyping);
    s.on("chat:rate_limit", onChatRateLimit);
    s.on("room:status_change", onRoomStatusChange);
    s.on("room:camera_permission_change", onCameraPermissionChange);
    s.on("room:stream_change", onStreamChange);
    s.on("host:transferred", onHostTransferred);
    s.on("host:kicked", onHostKicked);
    s.on("host:error", onHostError);
    s.on("media:status_change", onMediaStatusChange);

    if (s.connected) {
      onConnect();
    }

    return () => {
      s.emit("room:leave", { roomId: room.id });
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.off("presence:update", onPresenceUpdate);
      s.off("chat:message", onChatMessage);
      s.off("reaction:receive", onReactionReceive);
      s.off("chat:typing", onChatTyping);
      s.off("chat:rate_limit", onChatRateLimit);
      s.off("room:status_change", onRoomStatusChange);
      s.off("room:camera_permission_change", onCameraPermissionChange);
      s.off("room:stream_change", onStreamChange);
      s.off("host:transferred", onHostTransferred);
      s.off("host:kicked", onHostKicked);
      s.off("host:error", onHostError);
      s.off("media:status_change", onMediaStatusChange);
    };
  }, [room?.id, currentUser?.id, currentUser?.name, currentUser?.isGuest, passwordRequired, isHost, router, leaveMedia]);

  // Degraded HTTP-polling fallback ONLY when Socket.IO is disconnected (e.g. serverless without external socket server)
  useEffect(() => {
    if (!room?.id || !currentUser || passwordRequired || isConnected) return;

    let isMounted = true;
    const clientName = currentUser.name || "Viewer";
    const clientId = clientIdRef.current;

    const syncPresence = async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/presence`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            name: clientName,
            isHost,
            hasAudio: isVoiceActive && !isMicMuted,
            hasVideo: isCameraActive,
          }),
        });
        if (res.ok && isMounted) {
          const data = await res.json();
          if (data.viewerCount) setViewerCount(data.viewerCount);
          if (data.participants && data.participants.length > 0) {
            setParticipants(data.participants);
          }
        }
      } catch {}
    };

    const syncMessages = async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/messages`);
        if (res.ok && isMounted) {
          const data = await res.json();
          if (Array.isArray(data.messages) && data.messages.length > 0) {
            setMessages((prev) => {
              const prevIds = new Set(prev.map((m) => m.id));
              const newOnes = data.messages.filter((m: ChatMessage) => !prevIds.has(m.id));
              if (newOnes.length === 0) return prev;
              return [...prev, ...newOnes];
            });
          }
          if (Array.isArray(data.reactions) && data.reactions.length > 0) {
            const freshReactions = data.reactions.filter((r: FloatingReaction) => !seenReactionsRef.current.has(r.id));
            if (freshReactions.length > 0) {
              freshReactions.forEach((r: FloatingReaction) => seenReactionsRef.current.add(r.id));
              setFloatingReactions((prev) => [...prev, ...freshReactions]);
            }
          }
        }
      } catch {}
    };

    syncPresence();
    syncMessages();

    const interval = setInterval(() => {
      syncPresence();
      syncMessages();
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(interval);
      fetch(`/api/rooms/${encodeURIComponent(code)}/presence`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      }).catch(() => {});
    };
  }, [code, room?.id, currentUser, isHost, isVoiceActive, isMicMuted, isCameraActive, passwordRequired, isConnected]);

  // Guest Registration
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
      if (res.ok && data.user) {
        setCurrentUser(data.user);
        setGuestPromptOpen(false);
      }
    } catch (err) {
      console.error("Guest join failed:", err);
    }
  };

  // Password Verification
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
        setPasswordError(data.error || "Incorrect room password.");
      }
    } catch {
      setPasswordError("Verification failed. Please try again.");
    }
  };

  // Chat send (Socket.IO primary, REST fallback if disconnected)
  const handleSendMessage = (text: string) => {
    if (!room || !currentUser) return;

    if (socket && isConnected) {
      // No optimistic insert: server persists & echoes chat:message to everyone including sender
      socket.emit("chat:send", {
        roomId: room.id,
        content: text,
        senderName: currentUser.name,
        userId: currentUser.isGuest ? undefined : currentUser.id,
      });
      return;
    }

    const messageId = "msg_" + Math.random().toString(36).substring(2, 9);
    const newMsg: ChatMessage = {
      id: messageId,
      roomId: room.id,
      userId: currentUser.isGuest ? undefined : currentUser.id,
      senderName: currentUser.name,
      content: text,
      createdAt: new Date().toISOString(),
      isHost,
    };
    setMessages((prev) => [...prev, newMsg]);

    fetch(`/api/rooms/${encodeURIComponent(code)}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        senderName: currentUser.name,
        content: text,
      }),
    }).catch(() => {});
  };

  // Reactions (Socket.IO primary, REST fallback if disconnected)
  const handleSendReaction = (emoji: string) => {
    if (!room || !currentUser) return;

    if (socket && isConnected) {
      socket.emit("reaction:send", {
        roomId: room.id,
        emoji,
        senderName: currentUser.name,
      });
      return;
    }

    const reaction: FloatingReaction = {
      id: "react_" + Math.random().toString(36).substring(2, 9),
      emoji,
      senderName: currentUser.name,
      xPosition: Math.floor(Math.random() * 80) + 10,
    };
    setFloatingReactions((prev) => [...prev, reaction]);
    seenReactionsRef.current.add(reaction.id);

    fetch(`/api/rooms/${encodeURIComponent(code)}/messages`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reaction),
    }).catch(() => {});
  };

  // Typing state
  const handleTyping = (isTyping: boolean) => {
    if (!socket || !isConnected || !room || !currentUser) return;
    socket.emit("chat:typing", {
      roomId: room.id,
      name: currentUser.name,
      isTyping,
    });
  };

  // Copy Invite Link
  const handleCopyLink = () => {
    const inviteUrl = `${window.location.origin}/room/${code}`;
    navigator.clipboard.writeText(inviteUrl);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Host Controls (wired to server.ts host:action event)
  const hostAction = (
    action:
      | "lock_room"
      | "mute_all"
      | "toggle_camera_permission"
      | "kick_user"
      | "change_stream"
      | "transfer_host",
    extra: { targetSocketId?: string; value?: any } = {}
  ) => {
    if (!socket || !isConnected || !isHost || !room) return;
    socket.emit("host:action", { action, roomId: room.id, ...extra });
  };

  // Leave room
  const handleLeave = () => {
    if (socket && room?.id) {
      socket.emit("room:leave", { roomId: room.id });
    }
    leaveMedia();
    router.push("/");
  };

  // Password Protection Gate
  if (passwordRequired) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mb-4 shadow-lg shadow-amber-500/5">
          <Lock className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Private Watch Party</h2>
        <p className="text-xs text-gray-400 mb-6">
          This room is protected by the host. Please enter the password to enter the match stream.
        </p>

        <form onSubmit={handlePasswordSubmit} className="w-full space-y-4">
          <input
            type="password"
            required
            placeholder="Room Password"
            value={roomPasswordInput}
            onChange={(e) => setRoomPasswordInput(e.target.value)}
            className="w-full rounded-xl bg-gray-950 border border-gray-800 px-4 py-3 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
          />

          {passwordError && (
            <p className="text-xs text-red-400 bg-red-950/40 border border-red-900/50 rounded-lg p-2.5">
              {passwordError}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="flex-1 rounded-xl bg-gray-900 border border-gray-800 py-3 text-xs font-semibold text-gray-300 hover:border-gray-700"
            >
              Back to Home
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-600 py-3 text-xs font-bold text-black shadow-lg hover:from-amber-400 hover:to-yellow-500 transition-all"
            >
              Enter Match
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col flex-1 h-[calc(100vh-61px)] overflow-hidden bg-[#070b12]">
      {/* Floating Boundary Emoji Reactions */}
      <FloatingReactions reactions={floatingReactions} />

      {/* Room Navigation Sub-Bar */}
      <div className="h-12 border-b border-gray-800/80 bg-[#090e17] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <div className="truncate">
            <h1 className="text-xs sm:text-sm font-bold text-white truncate flex items-center gap-2">
              {room.title}
              {room.isLocked && (
                <span className="inline-flex items-center gap-1 rounded bg-red-950/80 border border-red-800 px-1.5 py-0.5 text-[10px] text-red-300 font-semibold">
                  <Lock className="h-2.5 w-2.5" /> Locked
                </span>
              )}
            </h1>
            <p className="text-[10px] text-gray-400 truncate">{room.teams}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Connection Status Indicator */}
          <div
            className={`hidden md:inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold ${
              isConnected
                ? "bg-emerald-950/40 border-emerald-800/60 text-emerald-400"
                : "bg-amber-950/40 border-amber-800/60 text-amber-300"
            }`}
            title={isConnected ? "Real-time Socket.IO connected" : "Connecting / HTTP fallback active"}
          >
            {isConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            <span>{isConnected ? "Realtime" : "Reconnecting"}</span>
          </div>

          {/* Invite Code Pill */}
          <button
            onClick={handleCopyLink}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-gray-900 border border-gray-800 hover:border-gray-700 px-2.5 py-1 text-xs text-gray-300 transition-colors"
            title="Click to copy invite link"
          >
            {isCopied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3 text-gray-400" />}
            <span className="font-mono text-amber-400 font-semibold">{code}</span>
          </button>

          {/* Viewer count pill */}
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900/60 border border-gray-800 px-2.5 py-1 text-xs text-gray-300">
            <Radio className="h-3 w-3 text-emerald-400 animate-pulse" />
            <span className="font-bold text-white">{viewerCount}</span>
            <span className="text-gray-400 hidden xs:inline">watching</span>
          </div>

          {/* Host Controls Trigger */}
          {isHost && (
            <button
              onClick={() => setIsHostModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:border-amber-500 px-2.5 py-1 text-xs text-amber-300 font-semibold transition-all"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Host Controls</span>
            </button>
          )}

          {/* Leave Room Button */}
          <button
            onClick={handleLeave}
            className="inline-flex items-center gap-1 rounded-lg bg-gray-900/80 border border-gray-800 hover:border-red-900/60 hover:text-red-300 px-2.5 py-1 text-xs text-gray-400 transition-colors"
            title="Leave watch party"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>

      {/* Media permission / Rate limit alert bar */}
      {(mediaPermissionError || rateLimitNotice) && (
        <div className="bg-amber-950/60 border-b border-amber-800/60 px-4 py-2 flex items-center justify-between text-xs text-amber-200 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
            <span>{mediaPermissionError || rateLimitNotice}</span>
          </div>
          <button
            onClick={() => {
              clearPermissionError();
              setRateLimitNotice(null);
            }}
            className="p-1 text-amber-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Party Area: Video + Participants vs Chat Sidebar */}
      <div className="flex flex-1 overflow-hidden relative">
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Cricket Match Stream Player */}
          <div className="flex-1 bg-black relative flex items-center justify-center overflow-hidden">
            <VideoPlayer
              streamUrl={room.streamUrl || "https://www.youtube.com/embed/gU74mNz64VU"}
              streamType={room.streamType || "YOUTUBE"}
              title={room.title}
              teams={room.teams}
              viewerCount={viewerCount}
            />
          </div>

          {/* Participant Webcam/Avatar Grid */}
          <div className="border-t border-gray-800/80 bg-[#0a0f18] shrink-0">
            <ParticipantGrid
              participants={participants}
              localStream={localStream}
              remoteStreams={remoteStreams}
              localSocketId={socket?.id || clientIdRef.current}
              currentUserName={currentUser?.name || "You"}
              isLocalHost={isHost}
              isLocalVoiceActive={isVoiceActive}
              isLocalMicMuted={isMicMuted}
              isLocalCameraActive={isCameraActive}
            />
          </div>

          {/* Bottom Stream & Media Action Bar */}
          <div className="h-14 border-t border-gray-800 bg-[#090d16] px-4 flex items-center justify-between shrink-0">
            {/* Voice & Camera Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={isVoiceActive ? toggleMic : joinVoiceChannel}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all shadow-sm ${
                  !isVoiceActive
                    ? "bg-gray-800 hover:bg-gray-700 text-gray-200"
                    : isMicMuted
                    ? "bg-red-600/20 text-red-400 border border-red-700/60"
                    : "bg-emerald-600 text-white hover:bg-emerald-500 shadow-emerald-900/40"
                }`}
              >
                {!isVoiceActive ? (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    <span>Join Voice</span>
                  </>
                ) : isMicMuted ? (
                  <>
                    <MicOff className="h-3.5 w-3.5" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    <span>Speaking</span>
                  </>
                )}
              </button>

              {room.allowCamera && (
                <button
                  onClick={toggleCamera}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all border ${
                    isCameraActive
                      ? "bg-emerald-600/20 border-emerald-500/50 text-emerald-400"
                      : "bg-gray-900 border-gray-800 hover:border-gray-700 text-gray-300"
                  }`}
                >
                  {isCameraActive ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{isCameraActive ? "Camera On" : "Camera Off"}</span>
                </button>
              )}

              {/* Push to talk checkbox */}
              {isVoiceActive && (
                <label className="hidden md:flex items-center gap-1.5 text-[11px] text-gray-400 select-none cursor-pointer ml-2">
                  <input
                    type="checkbox"
                    checked={pushToTalkEnabled}
                    onChange={(e) => setPushToTalkEnabled(e.target.checked)}
                    className="rounded bg-gray-900 border-gray-700 text-emerald-500 focus:ring-0"
                  />
                  <span>Push-to-Talk (Space)</span>
                </label>
              )}
            </div>

            {/* Quick Boundary Reaction Emojis */}
            <div className="flex items-center gap-1 sm:gap-2">
              <span className="text-[11px] font-bold text-gray-500 hidden lg:inline mr-1">Shout:</span>
              {[
                { label: "SIX! 💥", emoji: "💥" },
                { label: "FOUR! 🏏", emoji: "🏏" },
                { label: "WICKET! 🎯", emoji: "🎯" },
                { label: "CHEER! 👏", emoji: "👏" },
                { label: "WOW 🔥", emoji: "🔥" },
              ].map((btn) => (
                <button
                  key={btn.emoji}
                  onClick={() => handleSendReaction(btn.emoji)}
                  className="rounded-lg bg-gray-900/90 border border-gray-800 hover:border-amber-500/50 hover:bg-amber-500/10 px-2 py-1 text-xs font-bold text-gray-200 transition-all active:scale-95"
                >
                  <span className="mr-0.5">{btn.emoji}</span>
                  <span className="hidden xl:inline text-[10px]">{btn.label.split(" ")[0]}</span>
                </button>
              ))}

              {/* Mobile Chat Toggle Drawer Button */}
              <button
                onClick={() => setMobileChatOpen(!mobileChatOpen)}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-gray-900 border border-gray-800 px-3 py-2 text-xs font-semibold text-gray-200 relative ml-2"
              >
                <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
                <span>Chat</span>
                {messages.length > 0 && (
                  <span className="flex h-2 w-2 rounded-full bg-emerald-500 absolute -top-1 -right-1" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Chat Sidebar */}
        <div className="hidden lg:flex w-80 xl:w-96 border-l border-gray-800/80 bg-[#080d16] flex-col shrink-0">
          <ChatPanel
            messages={messages}
            currentUserId={currentUser?.id || clientIdRef.current}
            currentUserName={currentUser?.name || "Viewer"}
            isHost={isHost}
            onSendMessage={handleSendMessage}
            onSendReaction={handleSendReaction}
            onTyping={handleTyping}
            typingUsers={typingUsers}
          />
        </div>

        {/* Mobile Chat Drawer Backdrop */}
        {mobileChatOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileChatOpen(false)}
          />
        )}

        {/* Mobile Chat Drawer Slide-Up */}
        <div
          className={`fixed inset-x-0 bottom-0 z-50 h-[80vh] bg-[#090e17] border-t border-gray-800 flex flex-col transition-transform duration-300 ease-out lg:hidden ${
            mobileChatOpen ? "translate-y-0" : "translate-y-full pointer-events-none"
          }`}
        >
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-gray-950">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-bold text-white">Live Match Chat</span>
            </div>
            <button
              onClick={() => setMobileChatOpen(false)}
              className="p-1 rounded-lg text-gray-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            <ChatPanel
              messages={messages}
              currentUserId={currentUser?.id || clientIdRef.current}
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
          onLockToggle={(lock) => hostAction("lock_room", { value: lock })}
          onCameraPermissionToggle={(allow) => hostAction("toggle_camera_permission", { value: allow })}
          onMuteAll={() => hostAction("mute_all")}
          onKickUser={(socketId) => hostAction("kick_user", { targetSocketId: socketId })}
          onTransferHost={(socketId) => hostAction("transfer_host", { targetSocketId: socketId })}
          onChangeStream={(url, type) =>
            hostAction("change_stream", { value: { streamUrl: url, streamType: type } })
          }
        />
      )}
    </div>
  );
}
