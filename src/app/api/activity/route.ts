import { api, requireCreator } from "@/lib/auth";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

const GROUPS: Record<string, string[]> = {
  signin: ["signin", "signout", "signin_failed"],
  decks: ["deck_create", "deck_edit", "deck_rename", "deck_archive", "deck_unarchive", "deck_duplicate"],
  share: ["deck_finalize", "link_revoke", "link_restore"],
  projects: ["doc_add", "doc_edit", "doc_delete"],
  users: ["user_create", "user_update"],
};

// Creator only: the activity log, newest first, 100 at a time (pass ?before=<id> for more).
// Filters: user=<id>, group=<signin|decks|share|projects|users>, days=<n>, q=<text>.
export const GET = api(async (req: Request) => {
  await requireCreator();
  const p = new URL(req.url).searchParams;
  const where: string[] = [];
  const vals: unknown[] = [];
  const add = (sql: string, v: unknown) => { vals.push(v); where.push(sql.replace("?", "$" + vals.length)); };
  if (p.get("user")) add("a.user_id = ?", p.get("user"));
  if (p.get("group") && GROUPS[p.get("group")!]) add("a.action = any(?)", GROUPS[p.get("group")!]);
  const days = Number(p.get("days"));
  if (days > 0) add("a.at > now() - (? || ' days')::interval", String(Math.min(days, 3650)));
  if (p.get("q")) add("(a.target ilike ? or a.username ilike $X or a.detail::text ilike $X)".replace(/\$X/g, "$" + (vals.length + 1)), "%" + p.get("q")!.slice(0, 80) + "%");
  if (Number(p.get("before")) > 0) add("a.id < ?", Number(p.get("before")));
  const items = await q(
    `select a.id::text, a.at, a.user_id, coalesce(u.name, a.username) as name, coalesce(u.username, a.username) as username, u.role,
            a.action, a.target, a.target_id, a.detail, a.ip
       from activity a left join users u on u.id = a.user_id
      ${where.length ? "where " + where.join(" and ") : ""}
      order by a.id desc limit 101`,
    vals
  );
  const more = items.length > 100;
  // everyone's last sign-in and how much they did in the last 7 days
  const people = await q(
    `select u.id, u.name, u.username, u.role, u.active,
            (select max(at) from activity where user_id = u.id and action = 'signin') as last_signin,
            (select max(at) from activity where user_id = u.id) as last_seen,
            (select count(*)::int from activity where user_id = u.id and at > now() - interval '7 days' and action not in ('signin','signout','signin_failed')) as changes_7d
       from users u order by last_seen desc nulls last, u.name`
  );
  return Response.json({ items: items.slice(0, 100), more, people });
});
