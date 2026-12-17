import { q, q1 } from "./db";

// Activity log for the Creator-only "User activity" screen. Logging never breaks the action
// it records: every failure here is swallowed.
export interface Actor { id: string; username: string }

export function ipOf(req?: Request): string | null {
  if (!req) return null;
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
}

export async function logActivity(
  actor: Actor | null, action: string, target: string | null, targetId: string | null,
  detail: Record<string, unknown> = {}, req?: Request, username?: string
): Promise<void> {
  try {
    await q(
      "insert into activity (user_id, username, action, target, target_id, detail, ip) values ($1, $2, $3, $4, $5, $6, $7)",
      [actor?.id ?? null, actor?.username ?? username ?? null, action, target, targetId, JSON.stringify(detail), ipOf(req)]
    );
  } catch (e) { console.error("activity log", e); }
}

/**
 * Autosave runs every few seconds while someone edits, so repeated edits of the same thing by the
 * same person within 30 minutes are folded into one entry (its time moves on, its lists grow).
 */
export async function logEdit(
  actor: Actor, action: string, target: string, targetId: string,
  add: { slides?: string[]; added?: string[]; removed?: string[]; shared?: string[]; reordered?: boolean; items?: string[] },
  req?: Request
): Promise<void> {
  try {
    const last = await q1<{ id: string; detail: any }>(
      `select id::text, detail from activity where user_id = $1 and action = $2 and target_id = $3 and at > now() - interval '30 minutes'
       order by at desc limit 1`,
      [actor.id, action, targetId]
    );
    const merge = (a: unknown, b?: string[]) => [...new Set([...(Array.isArray(a) ? a : []), ...(b ?? [])])].slice(0, 60);
    const d = last ? last.detail || {} : {};
    const added = merge(d.added, add.added);
    const next = {
      slides: merge(d.slides, add.slides).filter((x) => !added.includes(x)),   // a new slide's later edits are part of "added"
      added, removed: merge(d.removed, add.removed),
      shared: merge(d.shared, add.shared), items: merge(d.items, add.items),
      reordered: !!(d.reordered || add.reordered), saves: (Number(d.saves) || 0) + 1,
    };
    if (last) await q("update activity set at = now(), target = $2, detail = $3 where id = $1", [last.id, target, JSON.stringify(next)]);
    else await logActivity(actor, action, target, targetId, next, req);
  } catch (e) { console.error("activity log", e); }
}
