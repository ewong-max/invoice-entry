import { AuthError, UserError } from "./types";
import { currentUser } from "./auth";

export const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** Turn thrown errors into JSON responses. */
export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthError) return bad("Please sign in.", 401);
    if (e instanceof UserError) return bad(e.message);
    console.error(e);
    return bad("Server error: " + (e as Error).message, 500);
  }
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** The signed-in user ("local" on the desktop app). Throws AuthError when not signed in. */
export async function requireUser(): Promise<string> {
  const u = await currentUser();
  if (!u) throw new AuthError("not signed in");
  return u.id;
}
