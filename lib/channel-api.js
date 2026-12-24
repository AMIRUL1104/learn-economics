import { NextResponse } from "next/server";
import { isAdmin } from "./auth";
import { col, oid } from "./db";
import { invalidatePublicData } from "./cache";

export const db = { col, oid };

export function adminRoute(handler, { invalidate = false } = {}) {
  return async (request, context) => {
    if (!isAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try {
      return NextResponse.json(await handler(request, context) || { ok: true });
    } catch (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    } finally {
      if (invalidate) invalidatePublicData();
    }
  };
}
