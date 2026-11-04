export type UserRole = "ADMIN" | "HOST" | "VIEWER";

export interface SafeUser {
  id: string;
  name: string;
  email?: string | null;
  role: UserRole;
  isBanned: boolean;
  createdAt: string;
}

export interface RoomData {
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
  hostId?: string | null;
  host?: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
  viewerCount?: number;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderName: string;
  userId?: string | null;
  content: string;
  createdAt: string;
  isHost?: boolean;
}

export interface PeerInfo {
  socketId: string;
  userId?: string;
  name: string;
  isHost: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
  isSpeaking: boolean;
  stream?: MediaStream;
}

export interface FloatingReaction {
  id: string;
  emoji: string;
  senderName: string;
  xPosition: number; // percentage from left (0 to 100)
}

