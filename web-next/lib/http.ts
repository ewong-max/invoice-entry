import { UserError } from "./store";

export const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** Turn thrown errors into JSON responses. */
export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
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
