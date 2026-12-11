import { connection } from "next/server";
import { getSettings, saveSettings } from "@/lib/store";
import { bad, body, handle } from "@/lib/http";

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function GET() {
  await connection();
  return handle(async () => Response.json({ ...(await getSettings()), desktop: process.env.INVOICE_DESKTOP === "1" }));
}

export async function POST(req: Request) {
  return handle(async () => {
    const b = await body(req);
    const company = clean(b.company, 100);
    const fy = clean(b.fy, 20);
    if (!company || !fy) return bad("Please enter both Company Name and Financial Year.");
    return Response.json(await saveSettings(company, fy));
  });
}
