"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Key,
  Radio,
  Plus,
  Users,
  Calendar,
  Lock,
  Unlock,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  Play,
  ExternalLink,
  Ban,
  Crown,
  Tv,
} from "lucide-react";
import { CricketMatch } from "@/lib/cricket-api";

interface AdminUser {
  id: string;
  name: string;
  email: string | null;
  role: "ADMIN" | "HOST" | "VIEWER";
  isBanned: boolean;
  createdAt: string;
}

interface AdminRoom {
  id: string;
  title: string;
  teams: string;
  matchTime: string;
  inviteCode: string;
  isLocked: boolean;
  hasPassword?: boolean;
  streamUrl: string | null;
  streamType: string;
  allowVoice: boolean;
  allowCamera: boolean;
  host?: { id: string; name: string } | null;
  createdAt: string;
}

export default function AdminPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState<"api-key" | "rooms" | "schedule" | "users">("api-key");

  // API Key Config State
  const [apiKey, setApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [keyNotice, setKeyNotice] = useState("");

  // Rooms State
  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create Room State
  const [newTitle, setNewTitle] = useState("");
  const [newTeams, setNewTeams] = useState("");
  const [newStreamUrl, setNewStreamUrl] = useState("");
  const [newStreamType, setNewStreamType] = useState("MP4");
  const [newPassword, setNewPassword] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Matches Schedule State
  const [matches, setMatches] = useState<CricketMatch[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  // Users Management State
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Initial Admin Authentication Check
  useEffect(() => {
    async function checkAdmin() {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (!data.authenticated || data.user?.role !== "ADMIN") {
          router.push("/login");
          return;
        }
        setIsAdmin(true);

        // Fetch initial config
        loadApiKeyConfig();
        loadRooms();
        loadMatches();
        loadUsers();
      } catch (err) {
        router.push("/login");
      } finally {
        setLoading(false);
      }
    }

    checkAdmin();
  }, [router]);

  const loadApiKeyConfig = async () => {
    try {
      const res = await fetch("/api/admin/config");
      const data = await res.json();
      if (res.ok) {
        setApiKey(data.apiKey || "");
        setHasApiKey(data.hasApiKey);
      }
    } catch {}
  };

  const loadRooms = async () => {
    try {
      const res = await fetch("/api/rooms");
      const data = await res.json();
      if (res.ok && data.rooms) {
        setRooms(data.rooms);
      }
    } catch {}
  };

  const loadMatches = async () => {
    setLoadingMatches(true);
    try {
      const res = await fetch("/api/admin/matches");
      const data = await res.json();
      if (res.ok && data.matches) {
        setMatches(data.matches);
      }
    } catch {}
    finally {
      setLoadingMatches(false);
    }
  };

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (res.ok && data.users) {
        setUsers(data.users);
      }
    } catch {}
    finally {
      setLoadingUsers(false);
    }
  };

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKey(true);
    setKeyNotice("");
    try {
      const res = await fetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey }),
      });
      const data = await res.json();
      if (res.ok) {
        setHasApiKey(apiKey.trim().length > 0);
        setKeyNotice("Cricket Match API key saved securely on server!");
        setTimeout(() => setKeyNotice(""), 3000);
      } else {
        alert(data.error || "Failed to save key");
      }
    } catch {
      alert("Failed to save API key");
    } finally {
      setSavingKey(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newTeams) return;

    setCreatingRoom(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          teams: newTeams,
          streamUrl: newStreamUrl || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
          streamType: newStreamType,
          password: newPassword || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.room) {
        console.log("Admin created room inviteCode:", data.room.inviteCode);
        setNewTitle("");
        setNewTeams("");
        setNewStreamUrl("");
        setNewPassword("");
        loadRooms();
        setActiveTab("rooms");
      }
    } catch {
      alert("Failed to create room");
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleQuickCreateFromMatch = async (match: CricketMatch) => {
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: match.title,
          teams: match.teams,
          streamUrl: match.suggestedStreamUrl,
          streamType: match.suggestedStreamType,
        }),
      });

      const data = await res.json();
      if (res.ok && data.room) {
        console.log("Admin spawned match room inviteCode:", data.room.inviteCode);
        loadRooms();
        setActiveTab("rooms");
      }
    } catch {
      alert("Failed to spawn match room");
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm("Are you sure you want to terminate this room?")) return;
    try {
      const res = await fetch(`/api/admin/rooms/${roomId}`, { method: "DELETE" });
      if (res.ok) {
        setRooms((prev) => prev.filter((r) => r.id !== roomId));
      }
    } catch {
      alert("Failed to delete room");
    }
  };

  const handleUserRoleChange = async (userId: string, role: string) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      if (res.ok) {
        loadUsers();
      }
    } catch {
      alert("Failed to change user role");
    }
  };

  const handleUserBanToggle = async (userId: string, currentBanned: boolean) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, isBanned: !currentBanned }),
      });
      if (res.ok) {
        loadUsers();
      }
    } catch {
      alert("Failed to toggle ban status");
    }
  };

  const copyInviteLink = (code: string) => {
    const url = `${window.location.origin}/room/${code}`;
    navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="text-xs text-gray-400">Verifying administrative credentials...</div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-gray-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-600 to-amber-400 text-white shadow-lg">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span>Admin Console</span>
              <span className="rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5">
                SUPERUSER
              </span>
            </h1>
            <p className="text-xs text-gray-400">Manage cricket match feeds, API keys, rooms, and users</p>
          </div>
        </div>

        {/* Global Warning if API key is missing */}
        {!hasApiKey && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-950/70 border border-amber-800/80 px-3.5 py-2 text-xs text-amber-300">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 animate-bounce" />
            <span>Cricket API key is missing. Set your match API key below before kick-off!</span>
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab("api-key")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "api-key"
              ? "bg-emerald-600 text-white"
              : "text-gray-400 hover:text-white hover:bg-gray-900"
          }`}
        >
          <Key className="h-4 w-4" />
          <span>Cricket API Key</span>
        </button>

        <button
          onClick={() => setActiveTab("rooms")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "rooms"
              ? "bg-emerald-600 text-white"
              : "text-gray-400 hover:text-white hover:bg-gray-900"
          }`}
        >
          <Radio className="h-4 w-4" />
          <span>Active Rooms ({rooms.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("schedule")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "schedule"
              ? "bg-emerald-600 text-white"
              : "text-gray-400 hover:text-white hover:bg-gray-900"
          }`}
        >
          <Calendar className="h-4 w-4" />
          <span>Match Schedule</span>
        </button>

        <button
          onClick={() => setActiveTab("users")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "users"
              ? "bg-emerald-600 text-white"
              : "text-gray-400 hover:text-white hover:bg-gray-900"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>User Moderation ({users.length})</span>
        </button>
      </div>

      {/* TAB 1: CRICKET API KEY CONFIG */}
      {activeTab === "api-key" && (
        <div className="rounded-2xl bg-[#0f172a] border border-gray-800 p-6 shadow-xl max-w-2xl">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm mb-1">
            <Key className="h-4 w-4" />
            <span>Cricket Match API Configuration</span>
          </div>
          <p className="text-xs text-gray-400 mb-6">
            Configure your sports match feed API key before each cricket match. The key is stored securely on the server and is never transmitted to client browsers.
          </p>

          {keyNotice && (
            <div className="mb-4 rounded-xl bg-emerald-950/70 border border-emerald-800/80 p-3 text-xs text-emerald-300 flex items-center gap-2">
              <Check className="h-4 w-4" />
              <span>{keyNotice}</span>
            </div>
          )}

          <form onSubmit={handleSaveApiKey} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Match Provider API Key / Token:
              </label>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="e.g. cwp_live_sports_key_xyz987"
                className="w-full rounded-xl bg-gray-950 border border-gray-700 px-4 py-2.5 text-xs text-white placeholder-gray-500 font-mono focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[11px] text-gray-500 mt-1 block">
                Status: {hasApiKey ? "🟢 Connected & Active" : "🔴 Missing API Key"}
              </span>
            </div>

            <button
              type="submit"
              disabled={savingKey}
              className="rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 px-5 py-2.5 text-xs font-bold text-white shadow hover:from-emerald-500 hover:to-green-500 transition-all disabled:opacity-50"
            >
              {savingKey ? "Saving securely..." : "Save API Key"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: ACTIVE ROOMS & QUICK CREATE */}
      {activeTab === "rooms" && (
        <div className="space-y-6">
          {/* Quick Create Room Form */}
          <div className="rounded-2xl bg-[#0f172a] border border-gray-800 p-6 shadow-xl">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-400" />
              <span>Create Official Watch Room</span>
            </h3>

            <form onSubmit={handleCreateRoom} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Teams Playing *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. IND vs PAK"
                  value={newTeams}
                  onChange={(e) => setNewTeams(e.target.value)}
                  className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Room Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ICC Finals Watch Party"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Stream URL / Embed</label>
                <input
                  type="text"
                  placeholder="HLS / MP4 / Embed URL"
                  value={newStreamUrl}
                  onChange={(e) => setNewStreamUrl(e.target.value)}
                  className="w-full rounded-xl bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={creatingRoom}
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2 px-4 text-xs font-bold text-white shadow transition-colors disabled:opacity-50"
                >
                  {creatingRoom ? "Spawning..." : "Spawn Match Room"}
                </button>
              </div>
            </form>
          </div>

          {/* Rooms Table */}
          <div className="rounded-2xl bg-[#0f172a] border border-gray-800 overflow-hidden shadow-xl">
            <div className="p-4 bg-gray-900/60 border-b border-gray-800 flex items-center justify-between">
              <span className="text-xs font-bold text-gray-200">Active Watch Parties</span>
              <span className="text-xs text-gray-400">{rooms.length} active</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-950/70 text-gray-400 border-b border-gray-800 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Teams / Title</th>
                    <th className="p-3">Invite Code</th>
                    <th className="p-3">Stream Type</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {rooms.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-900/40">
                      <td className="p-3">
                        <div className="font-bold text-white">{r.teams}</div>
                        <div className="text-[11px] text-gray-400">{r.title}</div>
                      </td>
                      <td className="p-3">
                        <span className="font-mono font-bold text-emerald-400 bg-gray-950 px-2 py-0.5 rounded border border-gray-800">
                          {r.inviteCode}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="rounded bg-gray-900 text-gray-300 px-2 py-0.5 text-[10px]">
                          {r.streamType}
                        </span>
                      </td>
                      <td className="p-3">
                        {r.isLocked ? (
                          <span className="text-red-400 font-semibold flex items-center gap-1">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        ) : (
                          <span className="text-emerald-400 font-semibold flex items-center gap-1">
                            <Unlock className="h-3 w-3" /> Live
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          onClick={() => copyInviteLink(r.inviteCode)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-900 hover:bg-gray-800 text-gray-200 border border-gray-700 text-[11px]"
                          title="Copy shareable link"
                        >
                          {copiedCode === r.inviteCode ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedCode === r.inviteCode ? "Copied" : "Copy Link"}</span>
                        </button>

                        <Link
                          href={`/room/${r.inviteCode}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-bold"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Join</span>
                        </Link>

                        <button
                          onClick={() => handleDeleteRoom(r.id)}
                          className="p-1 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40"
                          title="Terminate Room"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MATCH SCHEDULE MANAGEMENT */}
      {activeTab === "schedule" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-gray-900/60 border border-gray-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Curated Cricket Match Fixtures</h3>
              <p className="text-xs text-gray-400">Launch a dedicated watch room with one click</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matches.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl bg-[#0f172a] border border-gray-800 p-5 shadow-lg flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/80">
                      {m.tournament}
                    </span>
                    <span className="text-[11px] text-gray-400">{m.venue}</span>
                  </div>

                  <h4 className="text-base font-bold text-white mb-1">{m.teams}</h4>
                  <p className="text-xs text-gray-400 mb-3">{m.title}</p>
                </div>

                <div className="pt-3 border-t border-gray-800 flex items-center justify-between">
                  <span className="text-[11px] text-gray-400">
                    Starts: {new Date(m.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>

                  <button
                    onClick={() => handleQuickCreateFromMatch(m)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white shadow transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create Watch Party</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: USERS & MODERATION */}
      {activeTab === "users" && (
        <div className="rounded-2xl bg-[#0f172a] border border-gray-800 overflow-hidden shadow-xl">
          <div className="p-4 bg-gray-900/60 border-b border-gray-800">
            <h3 className="text-xs font-bold text-gray-200">User Roster & Access Controls</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-300">
              <thead className="bg-gray-950/70 text-gray-400 border-b border-gray-800 uppercase text-[10px]">
                <tr>
                  <th className="p-3">User</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-900/40">
                    <td className="p-3 font-semibold text-white">{u.name}</td>
                    <td className="p-3 text-gray-400">{u.email || "Guest"}</td>
                    <td className="p-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleUserRoleChange(u.id, e.target.value)}
                        className="rounded-lg bg-gray-900 border border-gray-700 px-2 py-1 text-xs text-white"
                      >
                        <option value="VIEWER">VIEWER</option>
                        <option value="HOST">HOST</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="p-3">
                      {u.isBanned ? (
                        <span className="text-red-400 font-bold">Suspended</span>
                      ) : (
                        <span className="text-emerald-400 font-semibold">Active</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleUserBanToggle(u.id, u.isBanned)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                          u.isBanned
                            ? "bg-emerald-950 border-emerald-800 text-emerald-300 hover:bg-emerald-900"
                            : "bg-red-950 border-red-800 text-red-300 hover:bg-red-900"
                        }`}
                      >
                        {u.isBanned ? "Unban User" : "Ban User"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

