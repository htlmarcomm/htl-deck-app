import { q } from "./db";
import type { SessionUser } from "./auth";

// Slides kept the same in every deck. A Creator's edit to one of them in any
// deck is published here; every deck, finalized version and share link that
// holds the same slide shows the newest published version (decks remember
// which version they have in `sharedRev`). A User's edit stays in their own
// deck until a Creator publishes a newer version of that slide.
//
// Not shared: slides built per deck (Selected Projects), the user's own blank
// slides (kind "custom") and slides with no stored markup (proposal pages).
const NOT_SHARED = new Set(["major_projects_customisable"]);

export interface Slide {
  uid?: string;
  key?: string;
  kind?: string;
  html?: string;
  sharedRev?: number;
  [k: string]: unknown;
}
interface Row { key: string; html: string; rev: string }

export function isShared(s: Slide): boolean {
  return !!s && typeof s.key === "string" && !!s.key && s.kind !== "custom" && s.kind !== "dynamic" &&
    !NOT_SHARED.has(s.key) && typeof s.html === "string" && s.html.length > 0;
}

const norm = (h: string | undefined) => String(h ?? "").replace(/\s+/g, " ").trim();

async function rowsFor(keys: string[]): Promise<Map<string, Row>> {
  const m = new Map<string, Row>();
  if (!keys.length) return m;
  for (const r of await q<Row>("select key, html, rev::text as rev from shared_slides where key = any($1)", [keys])) m.set(r.key, r);
  return m;
}

/** Bring a deck's slides up to the newest shared versions. Returns the same array, updated in place. */
export async function withSharedSlides<T extends Slide>(slides: T[] | undefined): Promise<T[]> {
  if (!Array.isArray(slides) || !slides.length) return slides ?? [];
  const keys = [...new Set(slides.filter(isShared).map((s) => s.key as string))];
  const rows = await rowsFor(keys);
  for (const s of slides) {
    if (!isShared(s)) continue;
    const r = rows.get(s.key as string);
    if (!r) continue;
    const rev = Number(r.rev);
    if ((Number(s.sharedRev) || 0) < rev) { s.html = r.html; s.sharedRev = rev; }
  }
  return slides;
}

/** List of every shared slide (for new decks: the slide picker starts from these). */
export async function allSharedSlides(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const r of await q<Row>("select key, html, rev::text as rev from shared_slides")) out[r.key] = r.html;
  return out;
}

/**
 * Called on autosave. Keeps each slide's sharedRev, and -- for a Creator -- publishes every
 * shared slide whose markup changed since the deck was last saved. Returns the keys published.
 */
export async function publishEdits(oldSlides: Slide[] | undefined, newSlides: Slide[] | undefined, user: SessionUser): Promise<string[]> {
  if (!Array.isArray(newSlides)) return [];
  const before = new Map<string, Slide>();
  for (const s of oldSlides ?? []) if (s && s.uid) before.set(s.uid, s);
  for (const s of newSlides) {                       // the client may not echo sharedRev back
    const o = s && s.uid ? before.get(s.uid) : undefined;
    if (o && s.sharedRev == null && o.sharedRev != null && o.key === s.key) s.sharedRev = o.sharedRev;
  }
  if (user.role !== "creator") return [];
  const changed = newSlides.filter((s) => {
    if (!isShared(s) || !s.uid) return false;
    const o = before.get(s.uid);
    return !!o && o.key === s.key && norm(o.html) !== norm(s.html);   // an edit, not a slide just added
  });
  if (!changed.length) return [];
  const current = await rowsFor([...new Set(changed.map((s) => s.key as string))]);
  const published: string[] = [];
  for (const s of changed) {
    const r = current.get(s.key as string);
    if (r && norm(r.html) === norm(s.html)) { s.sharedRev = Number(r.rev); continue; }   // already the shared version
    const up = await q<{ rev: string }>(
      `insert into shared_slides (key, html, rev, updated_by) values ($1, $2, nextval('shared_slides_rev_seq'), $3)
       on conflict (key) do update set html = excluded.html, rev = excluded.rev, updated_by = excluded.updated_by, updated_at = now()
       returning rev::text as rev`,
      [s.key, s.html, user.id]
    );
    s.sharedRev = Number(up[0].rev);
    current.set(s.key as string, { key: s.key as string, html: s.html as string, rev: up[0].rev });
    published.push(s.key as string);
  }
  return published;
}
