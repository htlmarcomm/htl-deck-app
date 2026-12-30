import fs from "node:fs";
import path from "node:path";
import { q } from "./db";
import type { SessionUser } from "./auth";

// Slides kept the same in every deck. A Creator's edit to one of them in any
// deck is published here; every deck, finalized version and share link that
// holds the same slide shows the newest published version (decks remember
// which version they have in `sharedRev`). A User's edit stays in their own
// deck until a Creator publishes a newer version of that slide.
//
// Not shared: slides built per deck (Selected Projects), slides made from a layout
// (key tpl_...), the user's own blank slides (kind "custom") and slides with no stored markup (proposal pages).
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
    !NOT_SHARED.has(s.key) && !s.key.startsWith("tpl_") && typeof s.html === "string" && s.html.length > 0;
}

// The editor adds layout-only styles while it shows a slide (zoom / min-height / --fit-extra on the
// slide root, empty style="" left by text tools). They are not edits, so compare without them.
export function norm(h: string | undefined): string {
  return String(h ?? "")
    .replace(/^(\s*<[a-z]+\b[^>]*?)\sstyle="[^"]*"/i, "$1")                 // the slide root's sizing
    .replace(/(?:zoom|min-height|--fit-extra)\s*:\s*[^;"]*;?\s*/gi, "")
    .replace(/\sstyle="\s*"/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// the slides as shipped in the app: a "shared" version identical to these is not an edit
let master: Record<string, string> | null = null;
function masterSlides(): Record<string, string> {
  if (master) return master;
  try {
    const html = fs.readFileSync(path.join(process.cwd(), "src", "frontend", "app.html"), "utf8");
    const m = html.match(/<script id="all-snippets-data" type="application\/json">([\s\S]*?)<\/script>/);
    master = m ? JSON.parse(m[1]) : {};
  } catch { master = {}; }
  return master as Record<string, string>;
}
const isMaster = (key: string, html: string) => { const m = masterSlides()[key]; return m != null && norm(m) === norm(html); };

// Master slides that were redesigned. A copy without the marker is the old design: every deck,
// version and share link moves to the new shipped slide, and an old published copy is dropped.
const REDESIGNED: Record<string, string> = {
  pj_orgstructure: 'data-rev="org-2026-12"',
};
// Small additions to master slides that older copies should pick up without losing their edits.
const KEYS_ROW = '<p class="t-caption"><span class="ss-k">KEYS:</span><span class="ss-v"></span></p>';
const KEYS_P = /<p\b[^>]*>\s*<span\b[^>]*class="[^"]*\bss-k\b[^"]*"[^>]*>\s*KEYS:\s*<\/span>[\s\S]*?<\/p>/g;
// one KEYS line per card: add it when missing, and fold repeats (from an earlier version of this upgrade) into one
function oneKeysRow(kv: string): string {
  const rows = kv.match(KEYS_P) || [];
  if (!rows.length) return kv + KEYS_ROW;
  if (rows.length === 1) return kv;
  const filled = rows.find((r) => /<span\b[^>]*\bss-v\b[^>]*>\s*[^<\s][^<]*<\/span>/.test(r)) || rows[0];
  let kept = false;
  return kv.replace(KEYS_P, (r) => (r === filled && !kept ? ((kept = true), r) : ""));
}
const UPGRADES: Record<string, (html: string) => string> = Object.fromEntries(
  ["pj_hosp1", "pj_hosp2", "pj_hosp3", "pj_hosp4"].map((k) => [k, (html: string) =>
    html.replace(/<div class="pjx-kv">([\s\S]*?)<\/div>/g, (_all, kv: string) => `<div class="pjx-kv">${oneKeysRow(kv)}</div>`)]),
);
const upgrade = (key: string, html: string) => (UPGRADES[key] ? UPGRADES[key](html) : html);

const outdated = (key: string, html: string | undefined) => {
  const mark = REDESIGNED[key];
  return !!mark && masterSlides()[key] != null && !String(html ?? "").includes(mark);
};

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
    if (outdated(s.key as string, s.html)) s.html = masterSlides()[s.key as string];
    else s.html = upgrade(s.key as string, s.html as string);
    const r = rows.get(s.key as string);
    if (r) r.html = upgrade(r.key, r.html);
    if (!r || isMaster(r.key, r.html) || outdated(r.key, r.html)) continue;
    const rev = Number(r.rev);
    if ((Number(s.sharedRev) || 0) < rev) { if (norm(s.html) !== norm(r.html)) s.html = r.html; s.sharedRev = rev; }
  }
  return slides;
}

/** List of every shared slide (for new decks: the slide picker starts from these). */
export async function allSharedSlides(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const noise: string[] = [];
  for (const r of await q<Row>("select key, html, rev::text as rev from shared_slides")) {
    r.html = upgrade(r.key, r.html);
    if (isMaster(r.key, r.html) || outdated(r.key, r.html)) noise.push(r.key); else out[r.key] = r.html;
  }
  // "published" copies identical to the shipped slide were never real edits: drop them
  if (noise.length) await q("delete from shared_slides where key = any($1)", [noise]);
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
    return !!o && o.key === s.key &&
      norm(upgrade(o.key as string, String(o.html ?? ""))) !== norm(s.html) &&   // an edit, not a slide just added or upgraded
      !isMaster(s.key as string, s.html as string) &&                    // nor a return to the shipped slide
      !outdated(s.key as string, s.html);                                // nor an old design from a stale tab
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
