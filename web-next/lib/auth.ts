import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

/**
 * Cloud mode (AUTH_GITHUB_ID set): sign in with GitHub, session kept in a signed cookie.
 * Desktop mode: no sign-in, a single local user.
 */
// On Vercel we are always in cloud mode: if sign-in is not configured the site stays locked
// instead of falling back to "no login".
export const cloudMode = () => Boolean(process.env.AUTH_GITHUB_ID || process.env.VERCEL);

export const SESSION_COOKIE = "invoice_session";
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET || "");

export type SessionUser = { id: string; name: string };

export async function currentUser(): Promise<SessionUser | null> {
  if (!cloudMode()) return { id: "local", name: "" };
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !process.env.AUTH_SECRET) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (typeof payload.sub !== "string") return null;
    return { id: payload.sub, name: String(payload.name ?? "") };
  } catch {
    return null;
  }
}

export async function makeSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({ name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(key());
}

/** Only these GitHub usernames may sign in (comma separated). Not set = nobody. */
export function isAllowed(login: string): boolean {
  const list = (process.env.ALLOWED_GITHUB_USERS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(login.toLowerCase());
}

/** A redirect that can also set cookies (Response.redirect() headers are read-only). */
export function redirectWithCookies(location: string | URL, cookies: string[] = []): Response {
  const headers = new Headers({ Location: String(location) });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}
