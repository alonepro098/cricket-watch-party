import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server as SocketIOServer, Socket } from "socket.io";
import { getRedis } from "./src/lib/redis";
import { db } from "./src/lib/db";

const dev = process.env.NODE_ENV !== "production";
const hostname = dev ? "localhost" : "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

interface UserSession {
  socketId: string;
  roomId: string;
  userId?: string;
  name: string;
  isHost: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
}

// Rate limiting map: socketId -> lastMessageTimestamp[]
const messageRateLimitMap = new Map<string, number[]>();

function checkRateLimit(socketId: string, maxMessages = 5, windowMs = 3000): boolean {
  const now = Date.now();
  const timestamps = (messageRateLimitMap.get(socketId) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxMessages) {
    return false;
  }
  timestamps.push(now);
  messageRateLimitMap.set(socketId, timestamps);
  return true;
}

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error("Error occurred handling", req.url, err);
      res.statusCode = 500;
      res.end("Internal server error");
    }
  });

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(",").map((s) => s.trim()) : "*",
      methods: ["GET", "POST"],
      credentials: true,
    },
    transports: ["websocket", "polling"],
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  // Track connected users per room: roomId -> Map<socketId, UserSession>
  const roomSessions = new Map<string, Map<string, UserSession>>();

  io.on("connection", (socket: Socket) => {
    let currentRoomId: string | null = null;
    let currentUserSession: UserSession | null = null;

    // --- ROOM JOIN & PRESENCE ---
    socket.on("room:join", async (data: { roomId: string; userId?: string; name: string; isHost?: boolean }) => {
      const { roomId, userId, name, isHost } = data;
      currentRoomId = roomId;

      // Join socket room
      socket.join(roomId);

      if (!roomSessions.has(roomId)) {
        roomSessions.set(roomId, new Map());
      }
      const roomMap = roomSessions.get(roomId)!;

      currentUserSession = {
        socketId: socket.id,
        roomId,
        userId: userId || undefined,
        name: name || "Cricket Fan",
        isHost: !!isHost,
        hasAudio: false,
        hasVideo: false,
      };

      roomMap.set(socket.id, currentUserSession);

      // Track in Redis
      try {
        const redis = getRedis();
        await redis.sadd(`room:${roomId}:viewers`, socket.id);
      } catch (e) {
        // Fallback handled
      }

      // Broadcast viewer count and active participant list to all in the room
      const participants = Array.from(roomMap.values());
      io.to(roomId).emit("presence:update", {
        viewerCount: participants.length,
        participants,
      });

      // Send existing peer list to the joining user (for WebRTC mesh)
      const existingPeers = participants.filter((p) => p.socketId !== socket.id);
      socket.emit("webrtc:existing_peers", existingPeers);

      // Notify others in room
      socket.to(roomId).emit("webrtc:peer_joined", currentUserSession);
    });

    // --- CHAT MESSAGING ---
    socket.on("chat:send", async (data: { roomId: string; content: string; senderName: string; userId?: string }) => {
      const { roomId, content, senderName, userId } = data;
      if (!content || !content.trim()) return;

      // Rate limit check
      if (!checkRateLimit(socket.id)) {
        socket.emit("chat:rate_limit", { message: "Slow down! You're sending messages too fast." });
        return;
      }

      const cleanContent = content.trim().slice(0, 500);

      try {
        const msg = await db.message.create({
          data: {
            roomId,
            userId: userId || null,
            senderName: senderName || "Cricket Fan",
            content: cleanContent,
          },
        });

        // Broadcast to everyone in room
        io.to(roomId).emit("chat:message", {
          id: msg.id,
          roomId: msg.roomId,
          userId: msg.userId,
          senderName: msg.senderName,
          content: msg.content,
          createdAt: msg.createdAt,
          isHost: currentUserSession?.isHost || false,
        });
      } catch (err) {
        console.error("Failed to persist message:", err);
      }
    });

    // --- TYPING INDICATOR ---
    socket.on("chat:typing", (data: { roomId: string; name: string; isTyping: boolean }) => {
      socket.to(data.roomId).emit("chat:typing", {
        socketId: socket.id,
        name: data.name,
        isTyping: data.isTyping,
      });
    });

    // --- FLOATING EMOJI REACTIONS ---
    socket.on("reaction:send", (data: { roomId: string; emoji: string; senderName: string }) => {
      const xPosition = Math.floor(Math.random() * 80) + 10; // 10% to 90%
      io.to(data.roomId).emit("reaction:receive", {
        id: "rx_" + Math.random().toString(36).substring(2, 9),
        emoji: data.emoji,
        senderName: data.senderName,
        xPosition,
      });
    });

    // --- WEBRTC SIGNALING (MESH P2P) ---
    // Server acts strictly as a lightweight signaling relay
    socket.on("webrtc:signal", (data: { toSocketId: string; signal: any; type: string }) => {
      io.to(data.toSocketId).emit("webrtc:signal", {
        fromSocketId: socket.id,
        signal: data.signal,
        type: data.type,
      });
    });

    // Update media tracks status (Mic on/off, Cam on/off)
    socket.on("media:status", (data: { hasAudio: boolean; hasVideo: boolean }) => {
      if (currentUserSession && currentRoomId) {
        currentUserSession.hasAudio = data.hasAudio;
        currentUserSession.hasVideo = data.hasVideo;

        socket.to(currentRoomId).emit("media:status_change", {
          socketId: socket.id,
          hasAudio: data.hasAudio,
          hasVideo: data.hasVideo,
        });
      }
    });

    // --- HOST CONTROLS & MODERATION ---
    socket.on("host:action", async (data: {
      action: "lock_room" | "mute_all" | "toggle_camera_permission" | "kick_user" | "change_stream" | "transfer_host";
      roomId: string;
      targetSocketId?: string;
      value?: any;
    }) => {
      if (!currentUserSession?.isHost) {
        socket.emit("host:error", { message: "Only the room host can perform this action." });
        return;
      }

      const { action, roomId, targetSocketId, value } = data;

      try {
        switch (action) {
          case "lock_room": {
            await db.room.update({
              where: { id: roomId },
              data: { isLocked: !!value },
            });
            io.to(roomId).emit("room:status_change", { isLocked: !!value });
            break;
          }

          case "mute_all": {
            // Tell all clients except host to mute their audio
            socket.to(roomId).emit("host:force_mute");
            break;
          }

          case "toggle_camera_permission": {
            await db.room.update({
              where: { id: roomId },
              data: { allowCamera: !!value },
            });
            io.to(roomId).emit("room:camera_permission_change", { allowCamera: !!value });
            break;
          }

          case "kick_user": {
            if (targetSocketId) {
              io.to(targetSocketId).emit("host:kicked", { message: "You have been removed from this room by the host." });
              const targetSocket = io.sockets.sockets.get(targetSocketId);
              if (targetSocket) {
                targetSocket.leave(roomId);
              }
              const roomMap = roomSessions.get(roomId);
              if (roomMap) {
                roomMap.delete(targetSocketId);
                const participants = Array.from(roomMap.values());
                io.to(roomId).emit("presence:update", {
                  viewerCount: participants.length,
                  participants,
                });
                io.to(roomId).emit("webrtc:peer_left", { socketId: targetSocketId });
              }
            }
            break;
          }

          case "change_stream": {
            if (value?.streamUrl) {
              await db.room.update({
                where: { id: roomId },
                data: {
                  streamUrl: value.streamUrl,
                  streamType: value.streamType || "EMBED",
                },
              });
              io.to(roomId).emit("room:stream_change", {
                streamUrl: value.streamUrl,
                streamType: value.streamType || "EMBED",
              });
            }
            break;
          }

          case "transfer_host": {
            if (targetSocketId) {
              const roomMap = roomSessions.get(roomId);
              if (roomMap && roomMap.has(targetSocketId)) {
                currentUserSession.isHost = false;
                const newHostSession = roomMap.get(targetSocketId)!;
                newHostSession.isHost = true;

                io.to(roomId).emit("host:transferred", {
                  newHostSocketId: targetSocketId,
                  newHostName: newHostSession.name,
                });

                // Refresh participants list
                io.to(roomId).emit("presence:update", {
                  viewerCount: roomMap.size,
                  participants: Array.from(roomMap.values()),
                });
              }
            }
            break;
          }
        }
      } catch (err) {
        console.error(`Host action ${action} failed:`, err);
        socket.emit("host:error", { message: "Host action failed on server." });
      }
    });

    const cleanupParticipant = async () => {
      messageRateLimitMap.delete(socket.id);

      if (currentRoomId && roomSessions.has(currentRoomId)) {
        const roomMap = roomSessions.get(currentRoomId)!;
        roomMap.delete(socket.id);
        socket.leave(currentRoomId);

        try {
          const redis = getRedis();
          await redis.srem(`room:${currentRoomId}:viewers`, socket.id);
        } catch (e) {
          // Handled
        }

        const participants = Array.from(roomMap.values());
        io.to(currentRoomId).emit("presence:update", {
          viewerCount: participants.length,
          participants,
        });

        io.to(currentRoomId).emit("webrtc:peer_left", { socketId: socket.id });

        if (roomMap.size === 0) {
          roomSessions.delete(currentRoomId);
        }
        currentRoomId = null;
        currentUserSession = null;
      }
    };

    // --- EXPLICIT ROOM LEAVE ---
    socket.on("room:leave", cleanupParticipant);

    // --- DISCONNECT / CLEANUP ---
    socket.on("disconnect", cleanupParticipant);
  });

  httpServer.listen(port, () => {
    console.log(`🏏 Cricket Watch Party Server running on http://${hostname}:${port}`);
    console.log(`📡 Socket.IO server & WebRTC signaling active on port ${port}`);
  });
});

