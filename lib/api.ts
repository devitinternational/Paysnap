import { NextResponse } from "next/server";
import { UnauthorizedError } from "@/lib/session";

// Wrap a route handler: resolve auth errors to 401, others to 500.
export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handleError(e: unknown) {
  if (e instanceof UnauthorizedError) return fail("Unauthorized", 401);
  const msg = e instanceof Error ? e.message : "Server error";
  console.error(e);
  return fail(msg, 500);
}
