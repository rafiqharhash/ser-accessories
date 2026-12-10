import { NextResponse } from "next/server";
import { getDb } from "@/server/db/connection";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    await getDb().$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
  } catch (error) {
    logError("GET /api/health", error);
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
}
