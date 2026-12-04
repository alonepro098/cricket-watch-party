import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { UserRole } from "./types";

export const TOKEN_NAME = "cwp_auth_token";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required.");
  }
  return secret;
}

export interface TokenPayload {
  userId: string;
  email?: string | null;
  name: string;
  role: UserRole;
  isGuest?: boolean;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<TokenPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(TOKEN_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export function getUserFromRequest(request: NextRequest): TokenPayload | null {
  const token =
    request.cookies.get(TOKEN_NAME)?.value ||
    request.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  return verifyToken(token);
}

export function createGuestSession(name: string): { token: string; user: TokenPayload } {
  const guestId = "guest_" + Math.random().toString(36).substring(2, 10);
  const user: TokenPayload = {
    userId: guestId,
    name: name.trim() || `CricketFan_${Math.floor(100 + Math.random() * 900)}`,
    role: "VIEWER",
    isGuest: true,
  };
  const token = signToken(user);
  return { token, user };
}
