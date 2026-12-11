import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { cloudMode, redirectWithCookies } from "@/lib/auth";

export async function GET(req: NextRequest) {
  if (!cloudMode()) return redirectWithCookies(new URL("/", req.url));
  const state = randomBytes(16).toString("hex");
  const origin = process.env.AUTH_URL || req.nextUrl.origin;
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", process.env.AUTH_GITHUB_ID!);
  url.searchParams.set("redirect_uri", `${origin}/api/auth/callback`);
  url.searchParams.set("scope", "read:user");
  url.searchParams.set("state", state);
  const secure = origin.startsWith("https") ? "; Secure" : "";
  return redirectWithCookies(url, [`invoice_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600${secure}`]);
}
