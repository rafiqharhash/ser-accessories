import { NextResponse } from "next/server";
import { connectDB } from "@/server/db/connection";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    const db = await connectDB();
    const nativeDb = db.connection.db;
    if (!nativeDb) {
      throw new Error("DB handle unavailable");
    }
    await nativeDb.admin().command({ ping: 1 });
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
  } catch (error) {
    logError("GET /api/health", error);
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
}
