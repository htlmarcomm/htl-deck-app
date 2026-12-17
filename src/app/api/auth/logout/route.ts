import { cookies } from "next/headers";
import { api, currentUser, SESSION_COOKIE } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

export const POST = api(async (req: Request) => {
  const me = await currentUser().catch(() => null);
  if (me) await logActivity(me, "signout", null, null, {}, req);
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
});
