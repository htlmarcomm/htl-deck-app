"""Project cards: no client logos on the photos. Every card shows the project / client name
(bold) and then its location, like the other project slides. Names below were read from the
logos that used to sit on the photos. Cards marked None had a logo that could not be read
reliably -- they keep only the location until a name is filled in here.
Usage: python tools/apply_card_names.py   (safe to run again)"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "src", "frontend", "app.html")

# slide key -> {card index (0-based, reading order): name}
NAMES = {
    "pj_dcmajor": {1: "Nxtra", 2: "Colt", 3: "Princeton DG", 4: "AdaniConneX"},
    "pj_edu": {1: "ISB", 2: "SPJIMR", 3: None, 4: "VIT Bangalore", 5: None},
    "pj_ind": {0: "Godrej", 1: "Bestseller", 2: "Amazon", 3: "Reliance", 4: "Foxconn", 5: "TVS"},
    "pj_mfg": {0: "Aavishkar", 1: "Micromax", 2: "Firmenich", 3: "Kama", 4: None, 5: "Atlas Copco"},
    "pj_south1": {0: "TVS", 1: "Adani", 2: "Cognizant", 3: "Cisco", 4: "Caterpillar"},
    "pj_south2": {0: "Bank of America", 1: "IndusInd Bank", 2: "The Hive", 3: "Citibank"},
    "pj_south4": {1: "Qualcomm", 2: "Legato", 3: "Aavishkar", 4: "ISB", 5: "Uber"},
    "pj_south5": {0: "Foxconn", 1: "VIT Bangalore", 2: "L&T Infotech", 3: "Nielsen", 4: "HSBC"},
    "pj_pune1": {0: "Solitaire", 1: None, 2: "Mastercard", 3: "WeWork", 4: None, 5: "TIAA"},
    "pj_pune3b": {0: "Synechron", 1: "BNY", 2: "World Trade Center", 3: "Citi", 4: "Poonawalla Fincorp", 5: "Michelin"},
    "pj_pune3": {0: "Atomberg", 1: "45 Icon", 2: "Cadence", 3: None, 4: "NICE", 5: "TomTom"},
}

app = open(APP, encoding="utf-8").read()
m = re.search(r'(<script id="all-snippets-data" type="application/json">)(.*?)(</script>)', app, re.S)
snips = json.loads(m.group(2))
order = json.loads(re.search(r"var PROFILE_DECK_KEYS = (\[[^\]]*\])", app).group(1))

removed = named = 0
for key in order:
    h = snips[key]
    if "pjx-card" not in h:
        continue
    removed += h.count('class="pjx-logo"')
    h = re.sub(r'<img class="pjx-logo"[^>]*>', "", h)          # 1. logos off every project card
    names = NAMES.get(key, {})
    idx = [0]
    def fix(cm):
        i = idx[0]; idx[0] += 1
        card = cm.group(0)
        if names.get(i) is None:
            return card
        tx = re.search(r'<div class="pjx-tx">(.*?)</div>', card, re.S)
        ps = re.findall(r"<p[^>]*>(.*?)</p>", tx.group(1), re.S)
        nm = html.escape(names[i], quote=False)
        if ps and ps[0].strip() == nm:
            return card                                              # already done
        loc = ps[0].strip() if len(ps) == 1 else (ps[1].strip() if len(ps) >= 2 else "")
        new = '<div class="pjx-tx"><p class="t-caption is-b pjx-nm">' + nm + "</p>" + \
              ('<p class="t-caption pjx-lc">' + loc + "</p>" if loc else "") + "</div>"
        global named
        named += 1
        return card[:tx.start()] + new + card[tx.end():]
    h = re.sub(r'<article class="pjx-card">.*?</article>', fix, h, flags=re.S)
    snips[key] = h

app = app[:m.start(2)] + json.dumps(snips, ensure_ascii=False).replace("</", "<\\/") + app[m.end(2):]
open(APP, "w", encoding="utf-8").write(app)
print(removed, "logos removed;", named, "cards given a name")
