"""Project slides (section.pjx): calmer, Canva-like spacing.
  * photo panel width follows the grid: 3-across slides get the wide Canva panel (497px = 746/1920),
    4-across keep the narrow one (314px = 470/1920)
  * project grid: 56px outer margins (82/1920), 32px gutters, fixed photo height per row count,
    clear breathing room between name, divider and details, and between the two rows
  * a single row of cards gets bigger photos and sits in the middle of the slide
Rules go into <style id="project-slides-spacing"> after the deck CSS; each pjx section is tagged
pjx--r1 / pjx--r2 / pjx--r3 by row count (project-cards.js keeps the tag up to date on edit).
Usage: python tools/apply_project_spacing.py   (safe to run again)"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "src", "frontend", "app.html")

CSS = r"""
/* ---- project slides: spacing (tools/apply_project_spacing.py) ---- */
.real-scope section.pjx{--pjx-panel-w:314px; --pjx-x:calc(var(--pjx-panel-w) + 56px); --pjx-r:56px; --pjx-gap:32px; --pjx-ph-h:140px; --pjx-rowgap:44px;}
.real-scope section.pjx.pjx--c3{--pjx-panel-w:497px;}
.real-scope section.pjx.pjx--c3.pjx--r2{--pjx-ph-h:150px; --pjx-rowgap:44px;}
/* cards with three detail lines (MW / SCOPE / VALUE) */
.real-scope section.pjx.pjx--dense.pjx--r2{--pjx-ph-h:124px; --pjx-rowgap:32px;}
.real-scope section.pjx.pjx--r1{--pjx-ph-h:230px;}
.real-scope section.pjx.pjx--r3{--pjx-ph-h:84px; --pjx-rowgap:14px;}

/* panel heading: one style on every project slide (bold white, as in the Canva deck) */
.real-scope section.ss-flow2.pjx > .ss-head, .real-scope section.ss-flow2.pjx > .ss-head span{color:#fff !important; font-weight:700 !important;}

/* "PROJECTS" caption + rule */
.real-scope .pjx .pjx-label{left:var(--pjx-x) !important; right:var(--pjx-r) !important; top:60px !important; padding-bottom:10px;}

/* the grid */
.real-scope .pjx .pjx-grid{left:var(--pjx-x) !important; right:var(--pjx-r) !important; top:112px !important; bottom:64px !important;
  column-gap:var(--pjx-gap) !important; grid-template-rows:repeat(var(--rows), minmax(84px, var(--pjx-ph-h)) auto auto auto) !important; align-content:start;}
.real-scope .pjx.pjx--r1 .pjx-grid{align-content:center; bottom:96px !important;}

/* one card */
.real-scope .pjx .pjx-ph{border-radius:2px;}
.real-scope .pjx .pjx-tx{padding-top:12px;}
.real-scope .pjx .pjx-tx .pjx-nm{line-height:1.3;}
.real-scope .pjx .pjx-tx .pjx-lc{line-height:1.3; margin-top:2px !important;}
.real-scope .pjx .pjx-rule{margin:10px 0 9px !important; background:#d9d9d9 !important;}
.real-scope .pjx .pjx-kv{padding-bottom:var(--pjx-rowgap) !important;}
.real-scope .pjx .pjx-kv{display:grid; grid-template-columns:minmax(calc(var(--fs-caption) * 6.4), max-content) minmax(0,1fr); column-gap:8px; align-content:start;}
.real-scope .pjx .pjx-kv p{display:contents;}
.real-scope .pjx .pjx-kv .ss-k, .real-scope .pjx .pjx-kv .ss-v{line-height:1.5;}
.real-scope .pjx.pjx--r1 .pjx-kv{padding-bottom:0 !important;}
"""

app = open(APP, encoding="utf-8").read()
m = re.search(r'(<script id="all-snippets-data" type="application/json">)(.*?)(</script>)', app, re.S)
snips = json.loads(m.group(2))
n = 0
for k, h in snips.items():
    g = re.search(r'<div class="pjx-grid" style="--cols:(\d+);--rows:(\d+);">', h)
    if not g:
        continue
    rows = g.group(2)
    kv_lines = max([c.count("<p") for c in re.findall(r'<div class="pjx-kv">(.*?)</div>', h, re.S)] or [0])
    def tag(sm):
        cls = [c for c in sm.group(1).split() if not re.match(r"pjx--r\d$", c) and c != "pjx--dense"]
        i = cls.index("pjx") + 1 if "pjx" in cls else 0
        cls.insert(i, "pjx--r" + rows)
        if kv_lines >= 3:
            cls.insert(i + 1, "pjx--dense")
        return '<section class="' + " ".join(cls) + '"'
    snips[k] = re.sub(r'^<section class="([^"]*)"', tag, h, count=1)
    n += 1
app = app[:m.start(2)] + json.dumps(snips, ensure_ascii=False).replace("</", "<\\/") + app[m.end(2):]

block = '<style id="project-slides-spacing">' + CSS + "</style>\n"
app = re.sub(r'<style id="project-slides-spacing">.*?</style>\n', "", app, flags=re.S)
anchor = app.index('<style id="preque-look">')
app = app[:anchor] + block + app[anchor:]
open(APP, "w", encoding="utf-8").write(app)
print(n, "project slides tagged")
