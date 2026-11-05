"use client";

import { useState } from "react";
import { Lock, Unlock, MicOff, Video, VideoOff, UserX, Crown, X, Settings, Tv, Check } from "lucide-react";

interface Participant {
  socketId: string;
  name: string;
  isHost: boolean;
}

interface HostControlsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLocked: boolean;
  allowCamera: boolean;
  streamUrl: string;
  streamType: string;
  participants: Participant[];
  currentSocketId?: string;
  onLockToggle: (lock: boolean) => void;
  onCameraPermissionToggle: (allow: boolean) => void;
  onMuteAll: () => void;
  onKickUser: (socketId: string) => void;
  onTransferHost: (socketId: string) => void;
  onChangeStream: (streamUrl: string, streamType: string) => void;
}

export function HostControlsModal({
  isOpen,
  onClose,
  isLocked,
  allowCamera,
  streamUrl,
  streamType,
  participants,
  currentSocketId,
  onLockToggle,
  onCameraPermissionToggle,
  onMuteAll,
  onKickUser,
  onTransferHost,
  onChangeStream,
}: HostControlsModalProps) {
  const [newStreamUrl, setNewStreamUrl] = useState(streamUrl || "");
  const [newStreamType, setNewStreamType] = useState(streamType || "EMBED");
  const [streamSavedNotice, setStreamSavedNotice] = useState(false);

  if (!isOpen) return null;

  const handleSaveStream = (e: React.FormEvent) => {
    e.preventDefault();
    let url = newStreamUrl.trim();
    let type = newStreamType;
    if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
      url = `https://www.youtube.com/embed/${url}`;
      type = "YOUTUBE";
    }
    onChangeStream(url, type);
    setStreamSavedNotice(true);
    setTimeout(() => setStreamSavedNotice(false), 2500);
  };

  const otherParticipants = participants.filter((p) => p.socketId !== currentSocketId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl bg-[#0f172a] border border-gray-700/80 shadow-2xl p-6 text-gray-100 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Crown className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-white">Host Controls</h3>
              <p className="text-xs text-gray-400">Manage room permissions, stream, and attendees</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 pt-5">
          {/* Quick Room Toggles */}
          <div>
            <h4 className="text-xs uppercase font-bold tracking-wider text-gray-400 mb-3">Room Security & Media</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Lock toggle */}
              <button
                onClick={() => onLockToggle(!isLocked)}
                className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                  isLocked
                    ? "bg-red-950/40 border-red-800/80 text-red-200"
                    : "bg-gray-900/80 border-gray-800 text-gray-300 hover:border-gray-700"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {isLocked ? <Lock className="h-4 w-4 text-red-400" /> : <Unlock className="h-4 w-4 text-emerald-400" />}
                  <div>
                    <div className="text-xs font-semibold">{isLocked ? "Room Locked" : "Room Open"}</div>
                    <div className="text-[10px] text-gray-400">
                      {isLocked ? "No new guests can join" : "Anyone with link can join"}
                    </div>
                  </div>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isLocked ? "bg-red-900/60 text-red-300" : "bg-gray-800 text-gray-400"}`}>
                  {isLocked ? "ON" : "OFF"}
                </span>
              </button>

              {/* Allow/Disallow Camera */}
              <button
                onClick={() => onCameraPermissionToggle(!allowCamera)}
                className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                  !allowCamera
                    ? "bg-amber-950/40 border-amber-800/80 text-amber-200"
                    : "bg-gray-900/80 border-gray-800 text-gray-300 hover:border-gray-700"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {allowCamera ? <Video className="h-4 w-4 text-emerald-400" /> : <VideoOff className="h-4 w-4 text-amber-400" />}
                  <div>
                    <div className="text-xs font-semibold">{allowCamera ? "Cameras Allowed" : "Cameras Blocked"}</div>
                    <div className="text-[10px] text-gray-400">
                      {allowCamera ? "Users can toggle camera" : "Camera disabled for all"}
                    </div>
                  </div>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${allowCamera ? "bg-emerald-950 text-emerald-400" : "bg-amber-900/60 text-amber-300"}`}>
                  {allowCamera ? "ON" : "OFF"}
                </span>
              </button>
            </div>

            {/* Mute all button */}
            <div className="mt-3">
              <button
                onClick={onMuteAll}
                className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-gray-900/90 border border-gray-800 hover:border-red-800/60 text-gray-300 hover:text-red-400 hover:bg-red-950/20 text-xs font-semibold transition-colors"
              >
                <MicOff className="h-4 w-4" />
                <span>Mute All Viewers Immediately</span>
              </button>
            </div>
          </div>

          {/* Change Stream URL */}
          <div>
            <h4 className="text-xs uppercase font-bold tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
              <Tv className="h-3.5 w-3.5 text-emerald-400" />
              <span>Update Match Stream Feed</span>
            </h4>

            <form onSubmit={handleSaveStream} className="space-y-3 bg-gray-900/70 p-4 rounded-xl border border-gray-800">
              <div>
                <label className="block text-[11px] font-semibold text-gray-300 mb-1">
                  Stream URL / Embed URL:
                </label>
                <input
                  type="text"
                  value={newStreamUrl}
                  onChange={(e) => setNewStreamUrl(e.target.value)}
                  placeholder="https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8 or YouTube embed"
                  className="w-full rounded-lg bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold text-gray-300 mb-1">Format / Provider:</label>
                  <select
                    value={newStreamType}
                    onChange={(e) => setNewStreamType(e.target.value)}
                    className="w-full rounded-lg bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="EMBED">Iframe Embed (Sports provider widget)</option>
                    <option value="HLS">HLS Stream (.m3u8)</option>
                    <option value="MP4">Direct MP4 Video</option>
                    <option value="YOUTUBE">YouTube Video / Live</option>
                  </select>
                </div>

                <div className="self-end">
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition-colors"
                  >
                    {streamSavedNotice ? <Check className="h-3.5 w-3.5" /> : null}
                    <span>{streamSavedNotice ? "Updated!" : "Broadcast Feed"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Participant Moderation (Kick & Transfer Host) */}
          <div>
            <h4 className="text-xs uppercase font-bold tracking-wider text-gray-400 mb-2">
              Connected Members ({participants.length})
            </h4>

            {otherParticipants.length === 0 ? (
              <p className="text-xs text-gray-500 italic py-2">No other attendees connected yet.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {otherParticipants.map((p) => (
                  <div
                    key={p.socketId}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-gray-900/60 border border-gray-800 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-800 text-[10px] font-bold text-gray-300">
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-gray-200">{p.name}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onTransferHost(p.socketId)}
                        title="Make Room Host"
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-semibold transition-colors"
                      >
                        <Crown className="h-3 w-3" />
                        <span>Make Host</span>
                      </button>

                      <button
                        onClick={() => onKickUser(p.socketId)}
                        title="Remove user from room"
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40 text-[10px] font-semibold transition-colors"
                      >
                        <UserX className="h-3 w-3" />
                        <span>Kick</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-gray-800 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-gray-800 hover:bg-gray-700 px-4 py-2 text-xs font-semibold text-gray-200 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

