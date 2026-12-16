"""Bring the Master Profile Deck in line with the reviewed preview file
("Master Profile Deck PreviewUpdatedByRashi.html").

Usage:  python tools/apply_profile_deck_2027.py <path-to-preview.html>

What it does, all inside src/frontend/app.html (+ public/media):
  * every slide in the preview replaces the app's slide of the same key
    (the picker sections stay as they are);
  * slides the app did not have yet (pj_vrv_2, quality_snippets_*) are added
    to the picker in their sections, to the workspace list and to the
    master-deck order;
  * the preview's new CSS rules (the ones the app does not have) go into
    one <style id="profile-deck-2027"> block after the slide CSS;
  * images embedded in the preview (data: URIs) are written to public/media
    under a content hash and referenced as /media/<hash>.<ext>;
  * project photos the preview drew from CSS classes (.ph-pNNNN) become
    inline background-image styles, so "Change photo" works on them.
Running it twice is harmless.
"""
import base64, hashlib, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "src", "frontend", "app.html")
MEDIA = os.path.join(ROOT, "public", "media")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

EXT = {"image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp",
       "image/gif": "gif", "image/svg+xml": "svg"}

# slides new to the app: (key, label, insert after key)
NEW_SLIDES = [
    ("pj_vrv_2", "Major Projects — VRV (2)", "pj_vrv"),
    ("quality_snippets_mechanical", "Quality Snippets — Mechanical", "quality_checklist"),
    ("quality_snippets_electrical", "Quality Snippets — Electrical", "quality_snippets_mechanical"),
    ("quality_snippets_fire_fighting", "Quality Snippets — Fire Fighting", "quality_snippets_electrical"),
    ("quality_snippets_piping", "Quality Snippets — Piping", "quality_snippets_fire_fighting"),
]


def css_blocks(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out, depth, start, i, q = [], 0, 0, 0, None
    while i < len(css):
        c = css[i]
        if q:
            if c == "\\":
                i += 2
                continue
            if c == q:
                q = None
        elif c in "\"'":
            q = c
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                out.append(css[start:i + 1].strip())
                start = i + 1
        elif c == ";" and depth == 0:
            out.append(css[start:i + 1].strip())
            start = i + 1
        i += 1
    return [b for b in out if b]


def norm(b):
    return re.sub(r"\s+", " ", b).strip()


def save_data_uri(m):
    mime, data = m.group(1), m.group(2)
    raw = base64.b64decode(data)
    name = hashlib.sha256(raw).hexdigest()[:16] + "." + EXT.get(mime, "bin")
    path = os.path.join(MEDIA, name)
    if not os.path.exists(path):
        with open(path, "wb") as f:
            f.write(raw)
    return "/media/" + name


def externalise(text):
    return re.sub(r"data:(image/[a-z+.-]+);base64,([A-Za-z0-9+/=]+)", save_data_uri, text)


def script_json(app, sid):
    m = re.search(r'(<script id="' + sid + r'" type="application/json">)(.*?)(</script>)', app, re.S)
    return m, json.loads(m.group(2))


def dump_json(obj):
    return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")


def main(preview_path):
    ref = open(preview_path, encoding="utf-8").read()
    app = open(APP, encoding="utf-8").read()

    # ---- slides in the preview, in order
    slides = re.findall(r'<div class="exported-slide" data-slide-key="([^"]+)">(.*?)</div>\s*(?=<div class="pv-label"|</main>)', ref, re.S)
    order = [k for k, _ in slides]
    print(len(slides), "slides in the preview")

    # ---- CSS: the preview's deck stylesheet (the shell's own two come first)
    styles = re.findall(r"<style[^>]*>(.*?)</style>", ref, re.S)
    deck_css = max(styles, key=len)
    have = set()
    for s in re.findall(r"<style[^>]*>(.*?)</style>", app, re.S):
        have |= set(norm(b) for b in css_blocks(s))
    # .ph-pNNNN photo classes -> inline styles
    photo = {}
    new_blocks = []
    for b in css_blocks(deck_css):
        pm = re.match(r"^[^{]*\.(ph-p\d+)\s*\{\s*background-image:\s*url\(([^)]*)\)\s*;?\s*\}$", b, re.S)
        if pm:
            photo[pm.group(1)] = externalise(pm.group(2).strip("'\""))
            continue
        if norm(b) not in have:
            new_blocks.append(b)
    # rules the app's own scripts inject at runtime were captured into the
    # preview too; they are not slide CSS -- keep only rules that touch slides
    new_blocks = [b for b in new_blocks if (".real-scope" in b or b.startswith(":root") or b.startswith("@font-face")
                                             or b.startswith("@keyframes") or ".exported-slide" in b or ".ss-" in b)]
    new_css = externalise("\n".join(new_blocks))
    # the preview wraps every slide in .exported-slide; inside the app the same
    # slides sit in picker / editor / share stages instead. Every Master Profile
    # Deck slide (and only those) carries .ss-flow2 on its <section>, so key the
    # rules on that -- same specificity, works in every place a slide is shown.
    new_css = new_css.replace(".exported-slide > section", "section.ss-flow2")
    print(len(photo), "project photos moved inline;", len(new_blocks), "new CSS rules")

    def fix_slide(h):
        h = externalise(h.strip())
        def ph(m):
            cls = m.group(1).split()
            url = None
            keep = []
            for c in cls:
                if c in photo:
                    url = photo[c]
                else:
                    keep.append(c)
            if not url:
                return m.group(0)
            return 'class="' + " ".join(keep) + '" style="background-image:url(' + url + ')"'
        return re.sub(r'class="([^"]*\bph-p\d+\b[^"]*)"', ph, h)

    new_snips = {k: fix_slide(h) for k, h in slides}

    # ---- snippets
    m, snips = script_json(app, "all-snippets-data")
    for k, h in new_snips.items():
        snips[k] = h
    app = app[:m.start(2)] + dump_json(snips) + app[m.end(2):]

    # ---- workspace list
    m, ws = script_json(app, "workspace-data")
    keys = [w["key"] for w in ws]
    for key, label, after in NEW_SLIDES:
        if key in new_snips and key not in keys:
            i = keys.index(after) + 1 if after in keys else len(keys)
            ws.insert(i, {"key": key, "label": label, "kind": "static", "slots": []})
            keys.insert(i, key)
    app = app[:m.start(2)] + dump_json(ws) + app[m.end(2):]

    # ---- picker cards (Master Profile Deck sections)
    def card(key, label):
        return ('<div class="thumb-card"><div class="thumb-stage-wrap"><div class="thumb-stage real-scope" data-key="' + key +
                '"></div></div><div class="thumb-card__order">0</div><div class="thumb-card__label">' + html.escape(label) +
                '</div><button class="thumb-card__toggle" aria-label="Hide slide">👁</button></div>')
    for key, label, after in NEW_SLIDES:
        if key not in new_snips or ('data-key="' + key + '"') in app.split('<script id="workspace-data"')[0]:
            continue
        pat = re.compile(r'(<div class="thumb-card[^"]*"><div class="thumb-stage-wrap"><div class="thumb-stage real-scope" data-key="' +
                         re.escape(after) + r'"></div></div>.*?aria-label="Hide slide">[^<]*</button></div>)')
        mm = pat.search(app)
        if not mm:
            raise SystemExit("picker card for " + after + " not found")
        app = app[:mm.end()] + card(key, label) + app[mm.end():]

    # ---- master profile deck order = the preview's order
    app = re.sub(r"var PROFILE_DECK_KEYS = \[[^\]]*\];", "var PROFILE_DECK_KEYS = " + json.dumps(order, separators=(",", ":")) + ";", app, count=1)

    # ---- every preview slide is laid out on the 1280px canvas
    m = re.search(r"var SLIDE_LAYOUT_W = \{(.*?)\n  \};", app, re.S)
    body = m.group(1)
    add = "".join("\n    " + k + ": 1280," for k in order if not re.search(r"\n\s*" + re.escape(k) + r":", body))
    app = app[:m.end(1)] + add + app[m.end(1):]

    # ---- CSS block
    block = '<style id="profile-deck-2027">\n/* Master Profile Deck 2027 layouts (from the reviewed preview). Generated by tools/apply_profile_deck_2027.py */\n' + new_css + "\n</style>\n"
    app = re.sub(r'<style id="profile-deck-2027">.*?</style>\n', "", app, flags=re.S)
    anchor = app.index('<style id="preque-look">')
    app = app[:anchor] + block + app[anchor:]

    open(APP, "w", encoding="utf-8").write(app)
    print("app.html updated")


if __name__ == "__main__":
    main(sys.argv[1])
