"use client";

import { useState, useRef } from "react";
import { Maximize2, Minimize2, Radio, Volume2, VolumeX, ShieldAlert, Tv } from "lucide-react";

interface VideoPlayerProps {
  streamUrl?: string | null;
  streamType?: string;
  title: string;
  teams: string;
  viewerCount?: number;
}

export function VideoPlayer({ streamUrl, streamType = "EMBED", title, teams, viewerCount = 1 }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };

  // Helper to determine if URL is a direct video file or iframe embed
  const isDirectVideo =
    streamType === "MP4" ||
    streamType === "HLS" ||
    (streamUrl && (streamUrl.endsWith(".mp4") || streamUrl.endsWith(".webm") || streamUrl.endsWith(".m3u8")));

  // Format YouTube URL to embed if standard watch link
  const getEmbedUrl = (url: string) => {
    if (!url) return "";
    if (url.includes("youtube.com/watch?v=")) {
      const videoId = url.split("watch?v=")[1]?.split("&")[0];
      return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=0&rel=0`;
    }
    if (url.includes("youtu.be/")) {
      const videoId = url.split("youtu.be/")[1]?.split("?")[0];
      return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=0&rel=0`;
    }
    return url;
  };

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col w-full h-full bg-black rounded-xl overflow-hidden border border-gray-800 shadow-2xl group"
    >
      {/* Top match header overlay */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between p-3.5 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none">
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <div className="flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-1 text-xs font-bold text-white shadow-lg backdrop-blur-md">
            <Radio className="h-3.5 w-3.5 animate-pulse text-white" />
            <span>LIVE MATCH</span>
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-white drop-shadow-md truncate max-w-[200px] sm:max-w-md">
              {teams || title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="flex items-center gap-1.5 rounded-full bg-emerald-950/80 border border-emerald-600/30 px-3 py-1 text-xs font-semibold text-emerald-400 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping-slow" />
            <span>{viewerCount} Watching</span>
          </div>

          <button
            onClick={toggleFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-900/70 border border-gray-700/60 text-gray-200 hover:text-white hover:bg-gray-800 transition-colors backdrop-blur-md"
            title="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Stream Area */}
      <div className="relative flex-1 w-full h-full flex items-center justify-center min-h-[340px] sm:min-h-[460px] bg-neutral-950">
        {streamUrl ? (
          isDirectVideo ? (
            <video
              ref={videoRef}
              src={streamUrl}
              autoPlay
              controls
              playsInline
              loop
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <iframe
              src={getEmbedUrl(streamUrl)}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0 absolute inset-0"
            />
          )
        ) : (
          /* Empty / Waiting for Stream Broadcast State */
          <div className="flex flex-col items-center justify-center p-8 text-center max-w-md">
            <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-900/60 to-emerald-700/30 border border-emerald-500/20 shadow-2xl mb-4">
              <span className="text-4xl">🏏</span>
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500"></span>
              </span>
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Awaiting Match Stream</h3>
            <p className="text-xs text-gray-400 mb-4 leading-relaxed">
              The host hasn&apos;t connected the live match feed yet. Sit tight or ask the host to provide the stream URL or iframe embed!
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-950/40 border border-emerald-800/40 px-3.5 py-1.5 text-xs text-emerald-300">
              <Tv className="h-4 w-4 text-emerald-400" />
              <span>Supports HLS (.m3u8), MP4 feeds, or licensed provider iframe embeds</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sub-bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-950/90 border-t border-gray-800/80 text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-gray-300">{title}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-gray-500">Peer-to-peer synced playback</span>
        </div>
      </div>
    </div>
  );
}

