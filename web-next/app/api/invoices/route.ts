import type { NextRequest } from "next/server";
import { store } from "@/lib/store";
import { isType, parseAmount, parseMonth } from "@/lib/shared";
import { bad, body, handle, requireUser } from "@/lib/http";

export async function GET(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    const type = req.nextUrl.searchParams.get("type");
    if (!isType(type)) return bad("Unknown invoice type.");
    return Response.json(await store.listInvoices(user, type));
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    const b = await body(req);
    if (!isType(b.type)) return bad("Unknown invoice type.");
    const month = parseMonth(b.month);
    if (month === null) return bad("Month must be a number from 1 to 12.");
    const cents = parseAmount(b.amount);
    if (cents === null) return bad("Please enter an RM amount, e.g. 1250.50");
    await store.addInvoice(user, b.type, month, cents);
    return Response.json(await store.listInvoices(user, b.type));
  });
}

export async function DELETE(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!Number.isSafeInteger(id) || id <= 0) return bad("Bad invoice id.");
    await store.deleteInvoice(user, id);
    return Response.json({ ok: true });
  });
}
