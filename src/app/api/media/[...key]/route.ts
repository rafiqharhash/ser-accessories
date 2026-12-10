import { NextResponse, type NextRequest } from "next/server";
import { getS3ObjectStream } from "@/server/storage/s3";
import { isPublicMediaKey } from "@/shared/schemas/upload";
import { logError } from "@/server/logger";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ key: string[] }> },
) {
  const { key: segments } = await context.params;

  if (
    !Array.isArray(segments) ||
    segments.length === 0 ||
    segments.some(
      (seg) =>
        !seg ||
        seg === "." ||
        seg === ".." ||
        seg.includes("..") ||
        seg.includes("\\") ||
        seg.includes("/"),
    )
  ) {
    return new NextResponse(null, { status: 404 });
  }

  const key = segments.join("/");
  if (!isPublicMediaKey(key)) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const object = await getS3ObjectStream(key);
    if (!object) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(object.body, {
      status: 200,
      headers: {
        "Content-Type": object.contentType,
        ...(object.contentLength !== undefined
          ? { "Content-Length": String(object.contentLength) }
          : {}),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logError("GET /api/media", error);
    return new NextResponse(null, { status: 500 });
  }
}
