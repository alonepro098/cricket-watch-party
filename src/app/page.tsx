"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Radio,
  Users,
  Mic,
  Video,
  Sparkles,
  ArrowRight,
  Shield,
  Plus,
  Play,
  Lock,
  Calendar,
  CheckCircle,
} from "lucide-react";

interface RoomItem {
  id: string;
  title: string;
  teams: string;
  matchTime: string;
  inviteCode: string;
  isLocked: boolean;
  hasPassword?: boolean;
  streamUrl?: string | null;
  streamType: string;
  allowVoice: boolean;
  allowCamera: boolean;
  createdAt: string;
}

const defaultRooms: RoomItem[] = [
  {
    id: "room-ind-aus-demo",
    title: "India vs Australia - Border-Gavaskar Trophy Watch Party",
    teams: "India vs Australia",
    matchTime: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
    inviteCode: "IND-AUS-2025",
    isLocked: false,
    hasPassword: false,
    streamUrl: "https://www.youtube.com/embed/gU74mNz64VU",
    streamType: "YOUTUBE",
    allowVoice: true,
    allowCamera: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "room-csk-mi-demo",
    title: "CSK vs MI - IPL Mega Watch Room",
    teams: "CSK vs MI",
    matchTime: new Date(Date.now() + 1000 * 60 * 180).toISOString(),
    inviteCode: "IPL-CSK-MI",
    isLocked: false,
    hasPassword: false,
    streamUrl: "https://www.youtube.com/embed/gU74mNz64VU",
    streamType: "YOUTUBE",
    allowVoice: true,
    allowCamera: true,
    createdAt: new Date().toISOString(),
  },
];

export default function HomePage() {
  const router = useRouter();
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [activeRooms, setActiveRooms] = useState<RoomItem[]>(defaultRooms);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form state for creating room
  const [title, setTitle] = useState("");
  const [teams, setTeams] = useState("");
  const [streamUrl, setStreamUrl] = useState("https://youtu.be/gU74mNz64VU");
  const [streamType, setStreamType] = useState("YOUTUBE");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    fetch("/api/rooms")
      .then((res) => res.json())
      .then((data) => {
        if (data.rooms) setActiveRooms(data.rooms);
      })
      .catch(() => {})
      .finally(() => setLoadingRooms(false));
  }, []);

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return;
    const clean = inviteCodeInput.trim().toUpperCase();
    router.push(`/room/${clean}`);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!title || !teams) {
      setFormError("Title and teams are required");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          teams,
          streamUrl: streamUrl || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
          streamType,
          password: password || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to create room");
        setCreating(false);
        return;
      }

      console.log("Created room inviteCode:", data.room.inviteCode);
      router.push(`/room/${data.room.inviteCode}`);
    } catch (err) {
      setFormError("An unexpected error occurred");
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section className="relative px-4 sm:px-6 py-12 sm:py-20 max-w-6xl mx-auto w-full text-center">
        {/* Glowing backdrop aura */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-950/80 border border-emerald-800/80 px-4 py-1.5 text-xs font-semibold text-emerald-300 mb-6 backdrop-blur-md shadow-lg shadow-emerald-950/30 animate-pulse-slow">
          <Radio className="h-3.5 w-3.5 text-emerald-400" />
          <span>Synchronized Cricket Streaming & Voice Watch Parties</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white mb-6 leading-tight sm:leading-none">
          Experience Cricket Live <br className="hidden sm:block" />
          <span className="bg-gradient-to-r from-emerald-400 via-green-300 to-amber-300 bg-clip-text text-transparent">
            With Your Squad
          </span>
        </h1>

        <p className="max-w-2xl mx-auto text-sm sm:text-lg text-gray-300 mb-10 leading-relaxed">
          Create a private stadium room in seconds. Watch match streams together with synced live chat, peer-to-peer voice channel, and floating boundary reactions!
        </p>

        {/* Action Controls Box */}
        <div className="max-w-xl mx-auto glass-panel-glow rounded-2xl p-4 sm:p-5 shadow-2xl mb-12">
          <form onSubmit={handleJoinByCode} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value)}
              placeholder="Enter Invite Code (e.g. IND-AUS-2025)"
              className="flex-1 rounded-xl bg-gray-950/90 border border-gray-700 px-4 py-3 text-sm text-white placeholder-gray-500 uppercase tracking-wider font-semibold focus:outline-none focus:border-emerald-500 transition-colors"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 px-6 py-3 text-sm font-bold text-white shadow-lg hover:from-emerald-500 hover:to-green-500 transition-all active:scale-95"
            >
              <span>Join Room</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-800/80 text-xs">
            <span className="text-gray-400">Want to host your own watch party?</span>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-bold text-emerald-400 hover:text-emerald-300 hover:underline transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create New Room</span>
            </button>
          </div>
        </div>

        {/* Feature Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-4xl mx-auto text-left">
          <div className="glass-panel p-3.5 rounded-xl border-gray-800">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs mb-1">
              <Mic className="h-4 w-4" />
              <span>P2P Voice Chat</span>
            </div>
            <p className="text-[11px] text-gray-400 leading-snug">Low-latency audio with optional Push-to-Talk</p>
          </div>

          <div className="glass-panel p-3.5 rounded-xl border-gray-800">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs mb-1">
              <Video className="h-4 w-4" />
              <span>Optional Camera</span>
            </div>
            <p className="text-[11px] text-gray-400 leading-snug">Privacy-first peer video: no recordings or forced cam</p>
          </div>

          <div className="glass-panel p-3.5 rounded-xl border-gray-800">
            <div className="flex items-center gap-2 text-green-400 font-bold text-xs mb-1">
              <span className="text-sm">🏏</span>
              <span>Boundary Reactions</span>
            </div>
            <p className="text-[11px] text-gray-400 leading-snug">Float SIXES, wickets, and cheering across the screen</p>
          </div>

          <div className="glass-panel p-3.5 rounded-xl border-gray-800">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs mb-1">
              <Shield className="h-4 w-4" />
              <span>Guest-Friendly</span>
            </div>
            <p className="text-[11px] text-gray-400 leading-snug">No app install or signup required for your friends</p>
          </div>
        </div>
      </section>

      {/* Active Watch Parties Showcase */}
      <section className="px-4 sm:px-6 py-10 max-w-6xl mx-auto w-full">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <Radio className="h-5 w-5 text-red-500 animate-pulse" />
              <span>Live & Active Match Rooms</span>
            </h2>
            <p className="text-xs text-gray-400 mt-1">Jump into any room below or click an invite link</p>
          </div>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-gray-900 border border-gray-800 hover:border-emerald-600/50 px-3.5 py-2 text-xs font-semibold text-gray-200 hover:text-white transition-colors"
          >
            <Plus className="h-4 w-4 text-emerald-400" />
            <span>Host Match</span>
          </button>
        </div>

        {loadingRooms ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-40 rounded-xl bg-gray-900/60 animate-pulse border border-gray-800" />
            ))}
          </div>
        ) : activeRooms.length === 0 ? (
          <div className="glass-panel p-8 rounded-2xl text-center border-gray-800">
            <span className="text-4xl">🏏</span>
            <h3 className="text-base font-bold text-white mt-2">No active watch rooms right now</h3>
            <p className="text-xs text-gray-400 mt-1 mb-4">Be the first to create a watch room for your squad!</p>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-emerald-500 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Create Watch Party</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeRooms.map((room) => (
              <div
                key={room.id}
                className="group relative rounded-2xl bg-[#0f172a]/90 border border-gray-800 hover:border-emerald-500/50 p-5 shadow-xl transition-all hover:shadow-emerald-950/20 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-950/80 border border-red-800/80 px-2.5 py-0.5 text-[10px] font-bold text-red-400">
                      <Radio className="h-3 w-3 animate-pulse" />
                      <span>MATCH ROOM</span>
                    </span>

                    <div className="flex items-center gap-2">
                      {room.hasPassword && (
                        <span title="Password Protected" className="flex items-center text-amber-400">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <span className="rounded bg-gray-900 border border-gray-700/80 px-2 py-0.5 text-[11px] font-mono font-bold text-emerald-400">
                        {room.inviteCode}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-white group-hover:text-emerald-400 transition-colors line-clamp-1 mb-1">
                    {room.teams}
                  </h3>
                  <p className="text-xs text-gray-400 line-clamp-1 mb-4">{room.title}</p>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-800/80">
                  <div className="flex items-center gap-3 text-[11px] text-gray-400">
                    <span className="flex items-center gap-1">
                      <Mic className="h-3 w-3 text-emerald-400" /> Voice
                    </span>
                    <span className="flex items-center gap-1">
                      <Video className="h-3 w-3 text-amber-400" /> Cam
                    </span>
                  </div>

                  <Link
                    href={`/room/${room.inviteCode}`}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white transition-all group-hover:scale-105"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Join Room</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create Room Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#0f172a] border border-gray-700/80 shadow-2xl p-6 text-gray-100">
            <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <span className="text-xl">🏏</span>
              <span>Create Cricket Watch Party</span>
            </h3>
            <p className="text-xs text-gray-400 mb-5">
              Set up a private room and share the invite code with your friends.
            </p>

            {formError && (
              <div className="mb-4 rounded-xl bg-red-950/60 border border-red-800/80 p-3 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">Teams Playing *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. India vs Australia"
                  value={teams}
                  onChange={(e) => setTeams(e.target.value)}
                  className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">Watch Party Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Border-Gavaskar Trophy Watch Party"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Stream URL or Embed (Optional):
                </label>
                <input
                  type="text"
                  placeholder="HLS (.m3u8), MP4 link, or YouTube/Embed code"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[10px] text-gray-500 mt-1 block">
                  Leave empty to test with sample sports reel or add live stream URL anytime later!
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Stream Type</label>
                  <select
                    value={streamType}
                    onChange={(e) => setStreamType(e.target.value)}
                    className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="MP4">Direct MP4 Video</option>
                    <option value="HLS">HLS Stream (.m3u8)</option>
                    <option value="EMBED">Iframe Embed</option>
                    <option value="YOUTUBE">YouTube Video</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Room Password (Optional)</label>
                  <input
                    type="password"
                    placeholder="Leave blank for public"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="rounded-xl bg-gray-800 hover:bg-gray-700 px-4 py-2 text-xs font-semibold text-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-bold text-white shadow transition-colors disabled:opacity-50"
                >
                  {creating ? "Creating Room..." : "Launch Party"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

