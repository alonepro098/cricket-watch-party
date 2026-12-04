"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import Hls from "hls.js";
import { Maximize2, Minimize2, Radio, Volume2, VolumeX, Tv, ExternalLink, AlertTriangle } from "lucide-react";

interface VideoPlayerProps {
  streamUrl?: string | null;
  videoId?: string;
  streamType?: string;
  title: string;
  teams?: string;
  viewerCount?: number;
}

export function VideoPlayer({
  streamUrl,
  videoId,
  streamType = "EMBED",
  title,
  teams,
  viewerCount = 1,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDirectMuted, setIsDirectMuted] = useState(true);
  const [streamError, setStreamError] = useState<string | null>(null);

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
      setIsDirectMuted(videoRef.current.muted);
    }
  };

  // Clean and parse URL (extract src if user pasted an entire <iframe> embed code)
  const parsedStreamUrl = useMemo(() => {
    const raw = streamUrl || videoId || "";
    if (!raw) return "";
    let clean = raw.trim();
    if (clean.includes("<iframe") && clean.includes("src=")) {
      const match = clean.match(/src=["']([^"']+)["']/i);
      if (match && match[1]) {
        clean = match[1];
      }
    }
    return clean;
  }, [streamUrl, videoId]);

  // Check if raw input is an 11-char YouTube ID (e.g. gU74mNz64VU)
  const isRawVideoId = useMemo(() => {
    if (parsedStreamUrl && /^[a-zA-Z0-9_-]{11}$/.test(parsedStreamUrl.trim())) return true;
    return !parsedStreamUrl && Boolean(videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId.trim()));
  }, [videoId, parsedStreamUrl]);

  // Check if URL is YouTube
  const isYouTube = useMemo(() => {
    if (isRawVideoId) return true;
    return /(?:youtu\.be\/|youtube\.com\/)/i.test(parsedStreamUrl);
  }, [isRawVideoId, parsedStreamUrl]);

  const isHls = useMemo(() => {
    if (isYouTube) return false;
    const lower = parsedStreamUrl.toLowerCase();
    return streamType === "HLS" || lower.endsWith(".m3u8");
  }, [isYouTube, parsedStreamUrl, streamType]);

  // Check if URL is a direct media file (.mp4, .webm, .m3u8)
  const isDirectVideo = useMemo(() => {
    if (isYouTube) return false;
    const lower = parsedStreamUrl.toLowerCase();
    return (
      isHls ||
      streamType === "MP4" ||
      lower.endsWith(".mp4") ||
      lower.endsWith(".webm") ||
      lower.endsWith(".ogg")
    );
  }, [isYouTube, isHls, parsedStreamUrl, streamType]);

  // Extract clean YouTube embed URL (prefer explicit parsedStreamUrl over fallback videoId)
  const embedUrl = useMemo(() => {
    if (!parsedStreamUrl) {
      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId.trim())) {
        return `https://www.youtube.com/embed/${videoId.trim()}`;
      }
      return "";
    }

    if (/^[a-zA-Z0-9_-]{11}$/.test(parsedStreamUrl.trim())) {
      return `https://www.youtube.com/embed/${parsedStreamUrl.trim()}`;
    }

    if (isYouTube) {
      const ytMatch = parsedStreamUrl.match(
        /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|live\/|shorts\/))([\w-]{11})/i
      );
      if (ytMatch && ytMatch[1]) {
        return `https://www.youtube.com/embed/${ytMatch[1]}`;
      }
    }

    return parsedStreamUrl;
  }, [videoId, isYouTube, parsedStreamUrl]);

  // Reset stream error whenever stream URL changes
  useEffect(() => {
    setStreamError(null);
  }, [parsedStreamUrl, streamType]);

  // Attach hls.js for .m3u8 streams in Chrome/Firefox/Edge (native in Safari)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isHls || !parsedStreamUrl) return;

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = parsedStreamUrl;
      return;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hls.loadSource(parsedStreamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setStreamError(
            "Unable to load HLS stream. Verify the .m3u8 URL supports HTTPS and CORS."
          );
        }
      });
      return () => {
        hls.destroy();
      };
    } else {
      setStreamError("Your browser does not support HLS video playback.");
    }
  }, [isHls, parsedStreamUrl]);

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col w-full h-full bg-black rounded-xl overflow-hidden border border-gray-800 shadow-2xl group select-none"
    >
      {/* Top match header overlay */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between p-3.5 bg-gradient-to-b from-black/85 via-black/40 to-transparent pointer-events-none">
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
        {streamError ? (
          <div className="flex flex-col items-center justify-center p-8 text-center max-w-md">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-950/60 border border-red-800/60 text-red-400 mb-3">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h3 className="text-base font-bold text-white mb-1">Stream Playback Error</h3>
            <p className="text-xs text-gray-400 leading-relaxed">{streamError}</p>
          </div>
        ) : embedUrl || parsedStreamUrl ? (
          isDirectVideo ? (
            <div className="relative w-full h-full flex items-center justify-center">
              <video
                ref={videoRef}
                src={isHls ? undefined : parsedStreamUrl}
                autoPlay
                muted={isDirectMuted}
                controls
                playsInline
                loop={!isHls}
                onError={() =>
                  setStreamError(
                    "Unable to play video stream. Check that the URL is reachable over HTTPS and allows cross-origin playback."
                  )
                }
                className="w-full h-full object-contain bg-black"
              />
              <button
                onClick={toggleMute}
                className="absolute bottom-4 left-4 z-20 flex items-center gap-1.5 rounded-lg bg-black/70 border border-gray-700 px-3 py-1.5 text-xs text-white backdrop-blur-md hover:bg-black/90 transition-colors"
              >
                {isDirectMuted ? <VolumeX className="h-4 w-4 text-amber-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
                <span>{isDirectMuted ? "Click to Unmute" : "Mute Audio"}</span>
              </button>
            </div>
          ) : (
            <div className="relative w-full h-full aspect-video flex items-center justify-center">
              <iframe
                src={embedUrl}
                title={title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-0 absolute inset-0 bg-black"
              />
            </div>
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
              The host hasn&apos;t connected a live match feed yet. Provide a stream URL or YouTube Video ID (e.g. <code className="text-amber-400 font-mono">gU74mNz64VU</code>) to start streaming!
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-950/40 border border-emerald-800/40 px-3.5 py-1.5 text-xs text-emerald-300">
              <Tv className="h-4 w-4 text-emerald-400" />
              <span>Supports YouTube Video ID, HLS (.m3u8), MP4 feeds, or licensed provider iframe embeds</span>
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
          {parsedStreamUrl && !isRawVideoId && (
            <a
              href={parsedStreamUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1 text-[11px] text-gray-400 hover:text-emerald-400 transition-colors"
            >
              <span>Open Stream</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <span className="text-[11px] text-gray-500">Peer-to-peer synced playback</span>
        </div>
      </div>
    </div>
  );
}
