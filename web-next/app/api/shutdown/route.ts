import { bad } from "@/lib/http";

/** Only the packaged desktop launcher (INVOICE_DESKTOP=1) may be stopped from the page. */
export async function POST() {
  if (process.env.INVOICE_DESKTOP !== "1") return bad("Not available.", 404);
  setTimeout(() => process.exit(0), 300);
  return Response.json({ ok: true });
}
