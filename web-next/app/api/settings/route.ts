import { connection } from "next/server";
import { store } from "@/lib/store";
import { cloudMode, currentUser } from "@/lib/auth";
import { bad, body, handle, requireUser } from "@/lib/http";

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function GET() {
  await connection();
  return handle(async () => {
    const user = await currentUser();
    const info = { desktop: process.env.INVOICE_DESKTOP === "1", cloud: cloudMode() };
    if (!user) return Response.json({ ...info, signedOut: true, company: "", fy: "" });
    return Response.json({ ...(await store.getSettings(user.id)), ...info, user: user.name });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const b = await body(req);
    const company = clean(b.company, 100);
    const fy = clean(b.fy, 20);
    if (!company || !fy) return bad("Please enter both Company Name and Financial Year.");
    return Response.json(await store.saveSettings(user, company, fy));
  });
}
