"""Add an empty "KEYS:" metric under SCOPE on every card of the hospitality
project slides (pj_hosp1-4). The value is left blank to be filled in the app.
Re-runnable: cards that already have KEYS are left alone."""
import json, re, pathlib
APP = pathlib.Path(__file__).resolve().parents[1] / "src" / "frontend" / "app.html"
ROW = '<p class="t-caption"><span class="ss-k">KEYS:</span><span class="ss-v"></span></p>'
s = APP.read_text(encoding="utf8")
m = re.search(r'(<script id="all-snippets-data" type="application/json">)(.*?)(</script>)', s, re.S)
d = json.loads(m.group(2))
n = 0
for k in ("pj_hosp1", "pj_hosp2", "pj_hosp3", "pj_hosp4"):
    def add(mm):
        global n
        kv = mm.group(1)
        if 'ss-k">KEYS:' in kv: return mm.group(0)
        n += 1
        return '<div class="pjx-kv">' + kv + ROW + '</div>'
    d[k] = re.sub(r'<div class="pjx-kv">(.*?)</div>', add, d[k])
s = s[:m.start(2)] + json.dumps(d, ensure_ascii=False).replace("</", "<\\/") + s[m.end(2):]
APP.write_text(s, encoding="utf8")
print("KEYS added to", n, "cards")
