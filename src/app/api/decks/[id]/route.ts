import { api, requireUser } from "@/lib/auth";
import { q, q1 } from "@/lib/db";
import { cleanName, loadDeck } from "@/lib/decks";
import { norm, publishEdits, withSharedSlides } from "@/lib/shared-slides";
import { logActivity, logEdit } from "@/lib/activity";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = api(async (_req: Request, ctx: Ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const d = await loadDeck(id, u);
  if (d.state && Array.isArray(d.state.slides)) await withSharedSlides(d.state.slides);   // newest shared version of each slide
  const versions = await q1<{ n: number }>("select count(*)::int as n from deck_versions where deck_id = $1", [id]);
  return Response.json({ deck: { ...d, versions: versions!.n } });
});

// Autosave + rename + archive. Only the fields sent are changed.
export const PUT = api(async (req: Request, ctx: Ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const d = await loadDeck(id, u);
  const b = await req.json().catch(() => ({}));
  const sets: string[] = ["updated_at = now()"];
  const vals: unknown[] = [];
  if (b.name !== undefined) { vals.push(cleanName(b.name, d.name)); sets.push(`name = $${vals.length}`); }
  if (b.client_name !== undefined) { vals.push(b.client_name ? cleanName(b.client_name, "") : null); sets.push(`client_name = $${vals.length}`); }
  if (typeof b.archived === "boolean") { vals.push(b.archived); sets.push(`archived = $${vals.length}`); }
  let published: string[] = [];
  if (b.state !== undefined) {
    // a Creator's edit to a shared slide is published to every deck
    if (b.state && Array.isArray(b.state.slides)) published = await publishEdits(d.state && d.state.slides, b.state.slides, u);
    vals.push(JSON.stringify(b.state)); sets.push(`state = $${vals.length}`);
    // editing a finalized deck makes it a draft again until it is finalized
    sets.push("status = case when status = 'finalized' then 'draft' else status end");
  }
  vals.push(id);
  await q(`update decks set ${sets.join(", ")} where id = $${vals.length}`, vals);

  // activity log
  const owner = d.owner_id !== u.id
    ? { owner: (await q1<{ username: string }>("select username from users where id = $1", [d.owner_id]))?.username } : {};
  const name = b.name !== undefined ? cleanName(b.name, d.name) : d.name;
  if (b.name !== undefined && name !== d.name) await logActivity(u, "deck_rename", name, id, { from: d.name, ...owner }, req);
  if (typeof b.archived === "boolean" && b.archived !== d.archived) await logActivity(u, b.archived ? "deck_archive" : "deck_unarchive", name, id, owner, req);
  if (b.state && Array.isArray(b.state.slides)) {
    const ch = slideChanges(d.state && d.state.slides, b.state.slides);
    if (ch.slides.length || ch.added.length || ch.removed.length || ch.reordered || published.length)
      await logEdit(u, "deck_edit", name, id, { ...ch, shared: published }, req);
  }
  return Response.json({ ok: true, published });
});

// what changed between two saves of a deck, by slide (for the activity log)
function slideChanges(before: any[] | undefined, after: any[]) {
  const label = (s: any) => String(s.label || s.key || "Slide").slice(0, 60);
  const old = new Map<string, any>();
  for (const s of before ?? []) if (s && s.uid) old.set(s.uid, s);
  const now = new Set(after.filter((s) => s && s.uid).map((s) => s.uid));
  const slides: string[] = [], added: string[] = [], removed: string[] = [];
  for (const s of after) {
    if (!s || !s.uid) continue;
    const o = old.get(s.uid);
    if (!o) { added.push(label(s)); continue; }
    if (norm(o.html) !== norm(s.html) || JSON.stringify(o.elements ?? null) !== JSON.stringify(s.elements ?? null)) slides.push(label(s));
  }
  for (const [uid, o] of old) if (!now.has(uid)) removed.push(label(o));
  const keep = (list: any[]) => list.filter((s) => s && s.uid && old.has(s.uid) && now.has(s.uid)).map((s) => s.uid).join(",");
  const reordered = keep(before ?? []) !== keep(after);
  return { slides, added, removed, reordered };
}
