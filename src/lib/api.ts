import { NextResponse } from "next/server";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function jsonOk<T>(
  data: T,
  status = 200,
  headers?: HeadersInit,
): NextResponse<{ data: T }> {
  return NextResponse.json({ data }, { status, headers });
}

export function jsonError(
  code: string,
  message: string,
  status: number,
  details?: unknown,
  headers?: HeadersInit,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status, headers },
  );
}
