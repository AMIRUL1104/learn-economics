import crypto from "crypto";
import { cookies } from "next/headers";
export const makeToken = () =>
  crypto.createHmac("sha256", process.env.SESSION_SECRET || "").update(process.env.ADMIN_PASSWORD || "").digest("hex");
export function isAdmin() {
  const c = cookies().get("admin")?.value;
  const t = makeToken();
  return !!c && !!process.env.ADMIN_PASSWORD && c.length === t.length && crypto.timingSafeEqual(Buffer.from(c), Buffer.from(t));
}
