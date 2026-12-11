import { connection } from "next/server";
import { store } from "@/lib/store";
import { MONTHS, TYPES } from "@/lib/shared";
import { handle, requireUser } from "@/lib/http";

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
const amt = (c: number) => (c / 100).toFixed(2);

export async function GET() {
  await connection();
  return handle(async () => {
    const { company, fy, totals } = await store.monthlyReport(await requireUser());
    const lines = [q(company), q(`Financial Year ${fy}`), "", `Month,${TYPES.map((t) => `${t} (RM)`).join(",")}`];
    MONTHS.forEach((m, i) => lines.push([m, ...TYPES.map((t) => amt(totals[t][i]))].join(",")));
    lines.push(["Total", ...TYPES.map((t) => amt(totals[t].reduce((a, b) => a + b, 0)))].join(","));
    const name = `Invoice Report FY${fy.replace(/[^\w -]/g, "_")}.csv`;
    return new Response("﻿" + lines.join("\r\n") + "\r\n", {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` },
    });
  });
}
