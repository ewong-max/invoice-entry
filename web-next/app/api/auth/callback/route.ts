import type { NextRequest } from "next/server";
import { SESSION_COOKIE, cloudMode, isAllowed, makeSessionToken, redirectWithCookies } from "@/lib/auth";

const back = (origin: string, error?: string, cookies: string[] = []) =>
  redirectWithCookies(new URL(error ? `/?signin_error=${encodeURIComponent(error)}` : "/", origin), cookies);

export async function GET(req: NextRequest) {
  if (!cloudMode()) return back(req.nextUrl.origin);
  const origin = process.env.AUTH_URL || req.nextUrl.origin;
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const saved = req.cookies.get("invoice_oauth_state")?.value;
  if (!code || !state || state !== saved) return back(origin, "Sign-in expired. Please try again.");

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.AUTH_GITHUB_ID,
      client_secret: process.env.AUTH_GITHUB_SECRET,
      code,
      redirect_uri: `${origin}/api/auth/callback`,
    }),
  });
  const { access_token } = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!access_token) return back(origin, "GitHub sign-in failed. Please try again.");

  const me = await fetch("https://api.github.com/user", {
    headers: { Authorization: `Bearer ${access_token}`, Accept: "application/vnd.github+json", "User-Agent": "invoice-entry" },
  });
  const user = (await me.json().catch(() => ({}))) as { id?: number; login?: string };
  if (!user.id || !user.login) return back(origin, "Could not read your GitHub account.");
  if (!isAllowed(user.login)) return back(origin, `The GitHub account "${user.login}" is not allowed to use this app.`);

  const token = await makeSessionToken({ id: `github:${user.id}`, name: user.login });
  const secure = origin.startsWith("https") ? "; Secure" : "";
  return back(origin, undefined, [
    `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 30}${secure}`,
    `invoice_oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
  ]);
}
