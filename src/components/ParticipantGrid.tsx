"use client";

import { useEffect, useRef } from "react";
import { Mic, MicOff, Video, VideoOff, Crown, Radio } from "lucide-react";
import { RemotePeerStream } from "@/lib/useWebRTC";

interface Participant {
  socketId: string;
  name: string;
  isHost: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
}

interface ParticipantGridProps {
  participants: Participant[];
  remoteStreams: Map<string, RemotePeerStream>;
  localStream: MediaStream | null;
  localSocketId?: string;
  currentUserName: string;
  isLocalHost?: boolean;
  isLocalVoiceActive: boolean;
  isLocalMicMuted: boolean;
  isLocalCameraActive: boolean;
}

function RemoteVideoItem({ stream, hasAudio, hasVideo }: { stream: MediaStream; hasAudio: boolean; hasVideo: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (videoRef.current && hasVideo) {
      videoRef.current.srcObject = stream;
    }
  }, [stream, hasVideo]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <>
      <audio ref={audioRef} autoPlay playsInline />
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover rounded-xl"
        />
      ) : null}
    </>
  );
}

export function ParticipantGrid({
  participants,
  remoteStreams,
  localStream,
  localSocketId,
  currentUserName,
  isLocalHost,
  isLocalVoiceActive,
  isLocalMicMuted,
  isLocalCameraActive,
}: ParticipantGridProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localVideoRef.current && localStream && isLocalCameraActive) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isLocalCameraActive]);

  // Combine local user and other participants
  const otherParticipants = participants.filter((p) => p.socketId !== localSocketId);

  return (
    <div className="flex items-center gap-2.5 overflow-x-auto py-2 px-1 scrollbar-thin">
      {/* Local User Card */}
      <div className="relative flex-shrink-0 w-28 sm:w-32 h-24 sm:h-28 rounded-xl bg-gray-900/90 border border-emerald-600/30 overflow-hidden shadow-lg flex flex-col items-center justify-center p-2 text-center group">
        {isLocalCameraActive && localStream ? (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover -scale-x-100"
          />
        ) : (
          <div className="flex flex-col items-center">
            <div
              className={`flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full text-base font-bold text-white shadow-inner ${
                isLocalVoiceActive && !isLocalMicMuted
                  ? "bg-gradient-to-tr from-emerald-600 to-green-500 ring-2 ring-emerald-400 ring-offset-2 ring-offset-gray-900 animate-pulse"
                  : "bg-gray-800 text-gray-300"
              }`}
            >
              {currentUserName.charAt(0).toUpperCase()}
            </div>
          </div>
        )}

        {/* Overlay Badges */}
        <div className="absolute top-1.5 left-1.5 z-10 flex items-center gap-1">
          {isLocalHost && (
            <span className="flex items-center gap-0.5 rounded bg-amber-500/90 px-1 py-0.5 text-[9px] font-bold text-black shadow">
              <Crown className="h-2.5 w-2.5" />
              <span>HOST</span>
            </span>
          )}
        </div>

        <div className="absolute bottom-1.5 inset-x-1.5 z-10 flex items-center justify-between bg-black/60 backdrop-blur-sm px-1.5 py-0.5 rounded text-[10px] text-gray-200">
          <span className="truncate max-w-[55px] font-medium">{currentUserName} (You)</span>
          <div className="flex items-center gap-1">
            {isLocalVoiceActive ? (
              isLocalMicMuted ? (
                <MicOff className="h-3 w-3 text-red-400" />
              ) : (
                <Mic className="h-3 w-3 text-emerald-400" />
              )
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-gray-500" />
            )}
            {isLocalCameraActive && <Video className="h-3 w-3 text-emerald-400" />}
          </div>
        </div>
      </div>

      {/* Remote Participants */}
      {otherParticipants.map((peer) => {
        const peerMedia = remoteStreams.get(peer.socketId);
        const hasVideo = !!peerMedia && peerMedia.hasVideo;
        const hasAudio = !!peerMedia && peerMedia.hasAudio;

        return (
          <div
            key={peer.socketId}
            className="relative flex-shrink-0 w-28 sm:w-32 h-24 sm:h-28 rounded-xl bg-gray-900/90 border border-gray-800 overflow-hidden shadow-lg flex flex-col items-center justify-center p-2 text-center"
          >
            {peerMedia && hasVideo ? (
              <RemoteVideoItem stream={peerMedia.stream} hasAudio={hasAudio} hasVideo={hasVideo} />
            ) : (
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full text-base font-bold shadow-inner ${
                    hasAudio
                      ? "bg-gradient-to-tr from-emerald-600 to-green-500 text-white ring-2 ring-emerald-400 ring-offset-2 ring-offset-gray-900 animate-pulse"
                      : "bg-gray-800 text-gray-300"
                  }`}
                >
                  {peer.name.charAt(0).toUpperCase()}
                </div>
              </div>
            )}

            {/* Overlay Badges */}
            <div className="absolute top-1.5 left-1.5 z-10 flex items-center gap-1">
              {peer.isHost && (
                <span className="flex items-center gap-0.5 rounded bg-amber-500/90 px-1 py-0.5 text-[9px] font-bold text-black shadow">
                  <Crown className="h-2.5 w-2.5" />
                  <span>HOST</span>
                </span>
              )}
            </div>

            <div className="absolute bottom-1.5 inset-x-1.5 z-10 flex items-center justify-between bg-black/60 backdrop-blur-sm px-1.5 py-0.5 rounded text-[10px] text-gray-200">
              <span className="truncate max-w-[65px] font-medium">{peer.name}</span>
              <div className="flex items-center gap-1">
                {hasAudio ? (
                  <Mic className="h-3 w-3 text-emerald-400" />
                ) : (
                  <MicOff className="h-3 w-3 text-gray-500" />
                )}
                {hasVideo && <Video className="h-3 w-3 text-emerald-400" />}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

