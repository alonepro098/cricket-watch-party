"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Socket } from "socket.io-client";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun.services.mozilla.com" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ],
};

export interface RemotePeerStream {
  socketId: string;
  stream: MediaStream;
  hasAudio: boolean;
  hasVideo: boolean;
}

export function useWebRTC(socket: Socket | null, roomId: string, isAllowedCamera: boolean = true) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Map<string, RemotePeerStream>>(new Map());
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [pushToTalkEnabled, setPushToTalkEnabled] = useState<boolean>(false);
  const [isPushToTalkPressed, setIsPushToTalkPressed] = useState<boolean>(false);
  const [mediaPermissionError, setMediaPermissionError] = useState<string | null>(null);

  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingCandidates = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);

  // Sync ref
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  // Clean peer connection
  const closePeer = useCallback((socketId: string) => {
    const pc = peerConnections.current.get(socketId);
    if (pc) {
      pc.close();
      peerConnections.current.delete(socketId);
    }
    pendingCandidates.current.delete(socketId);
    setRemoteStreams((prev) => {
      const next = new Map(prev);
      next.delete(socketId);
      return next;
    });
  }, []);

  // Create or get RTCPeerConnection
  const getOrCreatePeer = useCallback((peerSocketId: string) => {
    if (peerConnections.current.has(peerSocketId)) {
      return peerConnections.current.get(peerSocketId)!;
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnections.current.set(peerSocketId, pc);

    // Add local tracks if available
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit("webrtc:signal", {
          toSocketId: peerSocketId,
          signal: event.candidate,
          type: "candidate",
        });
      }
    };

    // Handle incoming remote tracks
    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      setRemoteStreams((prev) => {
        const next = new Map(prev);
        const existing = next.get(peerSocketId);
        next.set(peerSocketId, {
          socketId: peerSocketId,
          stream: existing ? existing.stream : stream,
          hasAudio: stream.getAudioTracks().some((t) => t.enabled),
          hasVideo: stream.getVideoTracks().some((t) => t.enabled),
        });
        return next;
      });
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "disconnected" || pc.iceConnectionState === "failed" || pc.iceConnectionState === "closed") {
        closePeer(peerSocketId);
      }
    };

    return pc;
  }, [socket, closePeer]);

  // Initialize Voice channel (mic)
  const joinVoiceChannel = useCallback(async () => {
    setMediaPermissionError(null);
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      setLocalStream(audioStream);
      setIsVoiceActive(true);
      setIsMicMuted(false);

      // Add audio tracks to all existing peer connections
      audioStream.getTracks().forEach((track) => {
        peerConnections.current.forEach((pc) => {
          pc.addTrack(track, audioStream);
        });
      });

      socket?.emit("media:status", {
        hasAudio: true,
        hasVideo: isCameraActive,
      });

      // Renegotiate with peers
      peerConnections.current.forEach(async (pc, peerId) => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket?.emit("webrtc:signal", {
            toSocketId: peerId,
            signal: offer,
            type: "offer",
          });
        } catch (e) {
          console.error("Renegotiation failed for", peerId, e);
        }
      });
    } catch (err: any) {
      console.warn("Microphone access denied or unavailable:", err);
      setMediaPermissionError("Microphone permission denied. Voice chat disabled, but live match and text chat continue!");
      setIsVoiceActive(false);
    }
  }, [socket, isCameraActive]);

  // Toggle Microphone Mute
  const toggleMic = useCallback(() => {
    if (!localStream) return;
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      const muted = !audioTrack.enabled;
      setIsMicMuted(muted);
      socket?.emit("media:status", {
        hasAudio: !muted,
        hasVideo: isCameraActive,
      });
    }
  }, [localStream, socket, isCameraActive]);

  // Toggle Camera
  const toggleCamera = useCallback(async () => {
    if (!isAllowedCamera) {
      setMediaPermissionError("Host has currently disallowed cameras in this watch party room.");
      return;
    }

    setMediaPermissionError(null);

    if (isCameraActive) {
      // Turn off video track
      localStream?.getVideoTracks().forEach((track) => {
        track.stop();
        localStream.removeTrack(track);
      });
      setIsCameraActive(false);
      socket?.emit("media:status", {
        hasAudio: isVoiceActive && !isMicMuted,
        hasVideo: false,
      });
    } else {
      // Turn on video
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
        });

        const newVideoTrack = videoStream.getVideoTracks()[0];
        let currentStream = localStream;

        if (!currentStream) {
          currentStream = new MediaStream([newVideoTrack]);
          setLocalStream(currentStream);
        } else {
          currentStream.addTrack(newVideoTrack);
        }

        setIsCameraActive(true);

        // Add track to peers
        peerConnections.current.forEach((pc) => {
          pc.addTrack(newVideoTrack, currentStream!);
        });

        socket?.emit("media:status", {
          hasAudio: isVoiceActive && !isMicMuted,
          hasVideo: true,
        });

        // Trigger offer renegotiation
        peerConnections.current.forEach(async (pc, peerId) => {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket?.emit("webrtc:signal", {
              toSocketId: peerId,
              signal: offer,
              type: "offer",
            });
          } catch (e) {
            console.error("Renegotiation failed for", peerId, e);
          }
        });
      } catch (err: any) {
        console.warn("Camera access denied or unavailable:", err);
        setMediaPermissionError("Camera access denied or device not found.");
      }
    }
  }, [isAllowedCamera, isCameraActive, localStream, socket, isVoiceActive, isMicMuted]);

  // Leave Voice & Video
  const leaveMedia = useCallback(() => {
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
      setLocalStream(null);
    }
    setIsVoiceActive(false);
    setIsCameraActive(false);
    socket?.emit("media:status", { hasAudio: false, hasVideo: false });
  }, [localStream, socket]);

  // Push to talk key listener
  useEffect(() => {
    if (!pushToTalkEnabled || !localStream) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && e.target === document.body && !isPushToTalkPressed) {
        e.preventDefault();
        setIsPushToTalkPressed(true);
        const track = localStream.getAudioTracks()[0];
        if (track) track.enabled = true;
        setIsMicMuted(false);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && isPushToTalkPressed) {
        e.preventDefault();
        setIsPushToTalkPressed(false);
        const track = localStream.getAudioTracks()[0];
        if (track) track.enabled = false;
        setIsMicMuted(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [pushToTalkEnabled, isPushToTalkPressed, localStream]);

  // Signaling message handlers
  useEffect(() => {
    if (!socket) return;

    // Existing peers in room when this user joined
    const handleExistingPeers = (peers: Array<{ socketId: string }>) => {
      peers.forEach(async (peer) => {
        const pc = getOrCreatePeer(peer.socketId);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("webrtc:signal", {
            toSocketId: peer.socketId,
            signal: offer,
            type: "offer",
          });
        } catch (e) {
          console.error("Error creating initial offer for peer", peer.socketId, e);
        }
      });
    };

    // WebRTC signaling relay from another peer
    const handleSignal = async (data: { fromSocketId: string; signal: any; type: string }) => {
      const { fromSocketId, signal, type } = data;
      const pc = getOrCreatePeer(fromSocketId);

      try {
        if (type === "offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(signal));
          // Process any queued ICE candidates
          const queued = pendingCandidates.current.get(fromSocketId) || [];
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          pendingCandidates.current.delete(fromSocketId);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("webrtc:signal", {
            toSocketId: fromSocketId,
            signal: answer,
            type: "answer",
          });
        } else if (type === "answer") {
          await pc.setRemoteDescription(new RTCSessionDescription(signal));
          const queued = pendingCandidates.current.get(fromSocketId) || [];
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          pendingCandidates.current.delete(fromSocketId);
        } else if (type === "candidate") {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(signal));
          } else {
            const queued = pendingCandidates.current.get(fromSocketId) || [];
            queued.push(signal);
            pendingCandidates.current.set(fromSocketId, queued);
          }
        }
      } catch (e) {
        console.error("Signal handling error with", fromSocketId, e);
      }
    };

    const handlePeerLeft = (data: { socketId: string }) => {
      closePeer(data.socketId);
    };

    const handleForceMute = () => {
      if (localStream) {
        const audio = localStream.getAudioTracks()[0];
        if (audio) {
          audio.enabled = false;
          setIsMicMuted(true);
          socket.emit("media:status", {
            hasAudio: false,
            hasVideo: localStream.getVideoTracks().some((t) => t.enabled),
          });
        }
      }
    };

    socket.on("webrtc:existing_peers", handleExistingPeers);
    socket.on("webrtc:signal", handleSignal);
    socket.on("webrtc:peer_left", handlePeerLeft);
    socket.on("host:force_mute", handleForceMute);

    return () => {
      socket.off("webrtc:existing_peers", handleExistingPeers);
      socket.off("webrtc:signal", handleSignal);
      socket.off("webrtc:peer_left", handlePeerLeft);
      socket.off("host:force_mute", handleForceMute);
    };
  }, [socket, getOrCreatePeer, closePeer, localStream]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      peerConnections.current.forEach((pc) => pc.close());
      peerConnections.current.clear();
    };
  }, []);

  return {
    localStream,
    remoteStreams,
    isVoiceActive,
    isMicMuted,
    isCameraActive,
    pushToTalkEnabled,
    isPushToTalkPressed,
    mediaPermissionError,
    joinVoiceChannel,
    toggleMic,
    toggleCamera,
    leaveMedia,
    setPushToTalkEnabled,
    clearPermissionError: () => setMediaPermissionError(null),
  };
}

