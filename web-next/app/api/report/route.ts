import { connection } from "next/server";
import { monthlyReport } from "@/lib/store";
import { handle } from "@/lib/http";

export async function GET() {
  await connection();
  return handle(async () => Response.json(await monthlyReport()));
}
