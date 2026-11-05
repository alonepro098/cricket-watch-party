import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { comparePassword, signToken, TOKEN_NAME } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    const user = await db.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    if (user.isBanned) {
      return NextResponse.json({ error: "Your account has been suspended by an administrator" }, { status: 403 });
    }

    const isValid = await comparePassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    response.cookies.set(TOKEN_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: any) {
    const errorMsg = error?.message || String(error);
    console.error("Login error:", error);

    // Check for Supabase "email not confirmed" error
    if (errorMsg.toLowerCase().includes("email not confirmed") || errorMsg.toLowerCase().includes("confirm email")) {
      return NextResponse.json(
        {
          error: "Email not confirmed. In Supabase Dashboard: go to Authentication → Sign In / Providers → Email, and turn 'Confirm email' OFF.",
          isEmailNotConfirmed: true,
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ error: "Authentication failed. Please verify credentials." }, { status: 500 });
  }
}
