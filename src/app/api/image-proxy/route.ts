import dns from "node:dns/promises";
import net from "node:net";
import { api, HttpError, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// "Change photo" -> paste an image link: the browser can only crop a picture it is allowed to
// read, so a signed-in user's link is fetched here and handed back from our own origin.
// Public web addresses only (no private / internal networks), images only, max 10 MB.
const MAX = 10_000_000;
const OK = /^image\/(jpeg|jpg|png|webp|gif|avif)$/i;

function privateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return privateIp(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

async function checkHost(u: URL) {
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new HttpError(400, "Use a web address that starts with http:// or https://");
  if (u.username || u.password) throw new HttpError(400, "That link can't be used");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new HttpError(400, "That web address could not be found");
  if (addrs.some((a) => privateIp(a.address))) throw new HttpError(400, "That link can't be used");
}

export const GET = api(async (req: Request) => {
  await requireUser();
  const raw = new URL(req.url).searchParams.get("u") || "";
  let u: URL;
  try { u = new URL(raw); } catch { throw new HttpError(400, "That doesn't look like a web address"); }

  let res: Response | null = null;
  for (let hop = 0; hop < 4; hop++) {                       // follow redirects ourselves, re-checking each host
    await checkHost(u);
    res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(12_000),
      headers: { "User-Agent": "Mozilla/5.0 (HTL Deck Platform)", Accept: "image/avif,image/webp,image/*,*/*;q=0.5" } })
      .catch(() => { throw new HttpError(502, "Couldn't reach that link"); });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { u = new URL(res.headers.get("location")!, u); continue; }
    break;
  }
  if (!res || !res.ok) throw new HttpError(502, "That link didn't return a picture (" + (res ? res.status : "no answer") + ")");
  const type = (res.headers.get("content-type") || "").split(";")[0].trim();
  if (!OK.test(type)) throw new HttpError(415, "That link is a web page, not a picture. On Google Images open the picture, right-click it and choose \"Copy image address\".");
  const len = Number(res.headers.get("content-length") || 0);
  if (len > MAX) throw new HttpError(413, "That picture is too large (over 10 MB)");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX) throw new HttpError(413, "That picture is too large (over 10 MB)");
  return new Response(buf, { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
});
