import { connection } from "next/server";
import { store } from "@/lib/store";
import { handle, requireUser } from "@/lib/http";

export async function GET() {
  await connection();
  return handle(async () => Response.json(await store.monthlyReport(await requireUser())));
}
