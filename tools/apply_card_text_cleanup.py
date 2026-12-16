"""Project cards: one consistent way of writing everything.
  name      proper brand spelling / case, no location inside the name
  location  its own line, title case, full city names (Bangalore, Hyderabad, Gujarat ...)
  details   always in the order  MW / CAPACITY / AREA / SCOPE / VALUE / others
            AREA  ->  "<number> Sq. Ft."  (L / K / M kept as written, Indian commas for plain numbers)
            MW    ->  "<number> MW",  VALUE -> "<number> Cr"
            SCOPE ->  HVAC / MEP / VRV in capitals, other words in title case, joined with " & "
            empty placeholders ("-----") are dropped
Usage: python tools/apply_card_text_cleanup.py   (safe to run again)"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "src", "frontend", "app.html")

# (slide, card index) -> (name, location); None = leave that part as it is
FIX = {
    ("major_projects_customisable", 2): (None, "Bangalore"),
    ("pj_bfsi1", 2): (None, "Mumbai, Gujarat, Chennai & Bangalore"),
    ("pj_bfsi1", 4): ("Citibank", None),
    ("pj_bfsi2", 2): ("BNY Mellon", None),
    ("pj_bfsi3", 0): (None, "Chennai, Gujarat, Bangalore & Mumbai"),
    ("pj_bfsi3", 3): ("HSBC", "Bangalore"),
    ("pj_bfsi3", 4): ("Citibank", None),
    ("pj_cre2", 2): (None, "Hyderabad"),
    ("pj_cre2", 3): ("Poonawalla", None),
    ("pj_cre2", 5): ("Crisil House", "Powai, Mumbai"),
    ("pj_cre2", 7): (None, "Gujarat"),
    ("pj_dcnew", 0): ("Adani", None),
    ("pj_dcnew", 1): ("Ctrl S", None),
    ("pj_dcnew", 3): ("Ctrl S", None),
    ("pj_dcmajor", 0): ("Greenfield DC", "Hyderabad & Mumbai"),
    ("pj_edu", 5): ("Bombay Scottish", "Mumbai"),
    ("pj_hosp1", 0): ("Hyatt Regency", "Pune"),
    ("pj_hosp1", 1): ("Vivanta by Taj", "Thane"),
    ("pj_hosp1", 2): ("Yogi Midtown Hotel", "Mumbai"),
    ("pj_hosp1", 3): ("Ibis", "Navi Mumbai"),
    ("pj_hosp1", 4): ("DoubleTree by Hilton", "Delhi"),
    ("pj_hosp1", 5): ("Click Hotels by Suba", "Mumbai"),
    ("pj_hosp2", 0): ("Welcomhotel by ITC", "Delhi"),
    ("pj_hosp2", 1): ("Vivanta by Taj", "Miramar, Goa"),
    ("pj_hosp2", 2): ("Soho House", "Mumbai"),
    ("pj_hosp2", 3): ("Sarovar", "Bodhgaya"),
    ("pj_hosp2", 4): ("Hyatt Regency", "Delhi"),
    ("pj_hosp2", 5): ("Lemon Tree Hotels", "Gurgaon"),
    ("pj_hosp3", 0): ("Effotel", "Navi Mumbai"),
    ("pj_hosp3", 1): ("Bloom Hotel", "Bangalore"),
    ("pj_hosp3", 2): ("Tropicana Resort & Spa", "Alibaug"),
    ("pj_hosp3", 3): ("Sea N Rock Hotel", None),
    ("pj_hosp3", 4): ("Radisson", "Alibaug"),
    ("pj_hosp3", 5): ("Royal Orchid", "Navi Mumbai"),
    ("pj_ind", 2): (None, "Mumbai, Bangalore & Delhi NCR"),
    ("pj_ind", 4): (None, "Bangalore"),
    ("pj_ind", 5): (None, "Hosur"),
    ("pj_mfg", 0): (None, "Bangalore"),
    ("pj_mfg", 4): ("Philips", "Chakan"),
    ("pj_res1", 4): ("Hinduja Bungalow", "Lutyens, Delhi"),
    ("pj_res1", 5): ("Sameer Gehlaut Penthouse", ""),
    ("pj_res2", 1): ("Ahuja Towers", None),
    ("pj_res2", 2): ("Indiabulls Blu", None),
    ("pj_res2", 3): (None, "Juhu, Mumbai"),
    ("pj_res2", 4): ("L&T Seawoods", None),
    ("pj_res2", 5): (None, "Andheri West, Mumbai"),
    ("pj_south1", 0): (None, "Hosur"),
    ("pj_south1", 1): (None, "Chennai"),
    ("pj_south1", 2): ("Cognizant (Phase 1 & 2)", "Coimbatore"),
    ("pj_south2", 0): (None, "Tamil Nadu"),
    ("pj_south2", 1): (None, "Tamil Nadu"),
    ("pj_south2", 2): (None, "Tamil Nadu"),
    ("pj_south2", 3): (None, "Tamil Nadu"),
    ("pj_south3", 0): ("Hiranandani Club House", "Chennai"),
    ("pj_south3", 1): ("RMZ Food Court", "Chennai Market Place"),
    ("pj_south3", 2): ("L'Oréal", "Chennai"),
    ("pj_south3", 3): ("KPMG", "Chennai"),
    ("pj_south4", 0): (None, "Hyderabad"),
    ("pj_south4", 1): (None, "Bangalore"),
    ("pj_south4", 5): (None, "Bangalore & Hyderabad"),
    ("pj_south5", 2): ("L&T Infotech Campus", "Mysore"),
    ("pj_south5", 3): (None, "Whitefield, Bangalore"),
    ("pj_south5", 4): (None, "MG Road, Bangalore"),
    ("pj_pune1", 0): (None, "Baner & Kharadi, Pune"),
    ("pj_pune1", 1): ("Nirlon", "Pune"),
    ("pj_pune1", 3): (None, "Pune"),
    ("pj_pune1", 4): ("UBS", "Pune"),
    ("pj_pune1", 5): (None, "Pune"),
    ("pj_pune3b", 0): (None, "Pune"),
    ("pj_pune3b", 1): (None, "Pune"),
    ("pj_pune3b", 4): (None, "Koregaon Park, Pune"),
    ("pj_pune3b", 5): (None, "Pune"),
    ("pj_pune3", 0): (None, "Hinjewadi, Pune"),
    ("pj_pune3", 3): ("Hexaware", "Pune"),
    ("pj_pune3", 4): ("NICE (3 Phases)", "Hinjewadi, Pune"),
    ("pj_mep1", 0): ("Siemens", None),
    ("pj_mep1", 2): (None, "Baner & Kharadi, Pune"),
    ("pj_mep1", 3): ("Purvankara", None),
    ("pj_mep1", 4): ("Micromax", None),
    ("pj_mep1", 5): ("Philips", "Pune"),
    ("pj_mep2", 1): ("Sumitomo (1st & 2nd Floor)", None),
    ("pj_mep2", 3): ("Ctrl S DC 8 & 9", "Mumbai"),
    ("pj_mep2", 5): (None, "Hosur"),
    ("pj_mep2", 7): ("SP Jain", None),
    ("pj_newwins", 5): ("Sumitomo BKC 1", None),
    ("pj_pune3b", 3): ("Citibank", None),
    ("pj_bfsi2", 4): (None, "Mumbai, Pune & Hyderabad"),
    ("pj_cre1", 4): (None, "Mumbai, Pune & Hyderabad"),
    ("pj_res1", 0): (None, "Worli, Mumbai"),
    ("pj_res2", 1): ("Ahuja Towers", "Worli, Mumbai"),
    ("pj_vrv", 1): ("Ahuja Towers", None),
    ("pj_vrv", 6): ("Poonawalla Fincorp", None),
}
# extra / changed detail rows: (slide, card) -> {KEY: value or None to drop}
KV_FIX = {
    ("pj_south1", 1): {"CAPACITY": "3 MW"},
    ("pj_cre1", 1): {"AREA": None},
    ("pj_bfsi1", 0): {"AREA": "1M Sq. Ft."},
    ("pj_south5", 2): {"VALUE": "1.5L"},
}
ORDER = ["MW", "CAPACITY", "AREA", "SCOPE", "VALUE", "BUILDINGS", "FLOORS", "TYPE", "COMPLETION"]
CAPS = {"hvac": "HVAC", "mep": "MEP", "vrv": "VRV", "gc": "GC", "ff": "Fire Fighting", "ch": "Chilled", "fitout": "Fitout",
        "fit": "Fit", "nvrv": "VRV"}


def norm_area(v):
    s = v.strip()
    if s in ("", "—", "-", "-----"):
        return s
    s = re.sub(r"(?i)\s*sq\.?\s*ft\.?|\s*sqft", "", s).strip()
    m = re.match(r"^([\d.,]+)\s*([LKMlkm]?)\.?$", s)
    if not m:
        return v.strip()
    num, unit = m.group(1).rstrip("."), m.group(2).upper()
    if not unit and "," not in num and num.isdigit() and len(num) > 3:   # 100000 -> 1,00,000
        head, tail = num[:-3], num[-3:]
        head = re.sub(r"(\d)(?=(\d\d)+$)", r"\1,", head)
        num = head + "," + tail
    return num + unit + " Sq. Ft."


def norm_scope(v):
    s = v.strip()
    if s in ("", "—"):
        return s
    s = s.replace("FIT OUT", "Fitout").replace("Fit out", "Fitout")
    parts = re.split(r"\s*(?:&|/|,|\+)\s*|\s+-\s+|-\s+", s)
    if len(parts) == 1:
        words = s.split()
        if len(words) == 2 and all(w.lower() in CAPS for w in words) and words[1].lower() != "gc":
            parts = words
    out = []
    for p in parts:
        if not p:
            continue
        ws = [CAPS.get(w.lower(), w[:1].upper() + w[1:].lower() if w.isupper() or w.islower() else w) for w in p.split()]
        out.append(" ".join(ws))
    joiner = " – " if re.search(r"\s-\s|-\s", s) and "Basebuild" in s else " & "
    return joiner.join(out)


def norm_value(k, v):
    s = v.strip()
    if k == "AREA":
        return norm_area(s)
    if k == "SCOPE":
        return norm_scope(s)
    if k == "MW":
        return s if s.upper().endswith("MW") else s + " MW"
    if k == "VALUE":
        s = re.sub(r"(?i)\s*crs?\.?$", "", s).strip()
        return s + " Cr" if re.match(r"^[\d.]+$", s) else s
    if k == "CAPACITY":
        return re.sub(r"(\d)\s*MW", r"\1 MW", s)
    return s


app = open(APP, encoding="utf-8").read()
m = re.search(r'(<script id="all-snippets-data" type="application/json">)(.*?)(</script>)', app, re.S)
snips = json.loads(m.group(2))
order = json.loads(re.search(r"var PROFILE_DECK_KEYS = (\[[^\]]*\])", app).group(1))
changed = 0

for key in order:
    h = snips[key]
    if "pjx-card" not in h:
        continue
    idx = [0]

    def card_fix(cm):
        global changed
        i = idx[0]; idx[0] += 1
        card = cm.group(0)
        # --- name / location
        tx = re.search(r'<div class="pjx-tx">(.*?)</div>', card, re.S)
        ps = [html.unescape(re.sub(r"<[^>]+>", "", p)).strip() for p in re.findall(r"<p[^>]*>(.*?)</p>", tx.group(1), re.S)]
        name = ps[0] if ps else ""
        loc = ps[1] if len(ps) > 1 else ""
        if not loc and " - " in name:                      # "Firmenich - Mumbai"
            name, loc = [x.strip() for x in name.split(" - ", 1)]
        fn, fl = FIX.get((key, i), (None, None))
        name = fn if fn is not None else name
        loc = fl if fl is not None else loc
        if loc.isupper() and len(loc) > 3:
            loc = loc.title()
        new_tx = '<div class="pjx-tx"><p class="t-caption is-b pjx-nm">' + html.escape(name, False) + "</p>" + \
                 ('<p class="t-caption pjx-lc">' + html.escape(loc, False) + "</p>" if loc else "") + "</div>"
        card = card[:tx.start()] + new_tx + card[tx.end():]
        # --- details
        kvm = re.search(r'<div class="pjx-kv">(.*?)</div>', card, re.S)
        if kvm:
            rows = [(html.unescape(re.sub(r"<[^>]+>", "", k)).strip().rstrip(":").upper(),
                     html.unescape(re.sub(r"<[^>]+>", "", v)).strip())
                    for k, v in re.findall(r'<span class="ss-k">(.*?)</span><span class="ss-v">(.*?)</span>', kvm.group(1), re.S)]
            d = {}
            for k, v in rows:
                d[k] = norm_value(k, v)
            for k, v in KV_FIX.get((key, i), {}).items():
                if v is None:
                    d.pop(k, None)
                else:
                    d[k] = v
            d = {k: v for k, v in d.items() if v not in ("-----",)}
            keys = sorted(d, key=lambda k: ORDER.index(k) if k in ORDER else 99)
            kv = "".join('<p class="t-caption"><span class="ss-k">' + k + ':</span><span class="ss-v">' +
                         html.escape(d[k], False) + "</span></p>" for k in keys)
            card = card[:kvm.start()] + '<div class="pjx-kv">' + kv + "</div>" + card[kvm.end():]
        if card != cm.group(0):
            changed += 1
        return card

    snips[key] = re.sub(r'<article class="pjx-card">.*?</article>', card_fix, h, flags=re.S)

# panel headings: one pattern, "MAJOR <SEGMENT> PROJECTS" (the segment also sits at the panel foot)
HEAD = {
    "major_projects_customisable": "SELECTED PROJECTS",
    "major_projects_segment_hospitals": "MAJOR HOSPITAL PROJECTS",
    "pj_edu": "MAJOR EDUCATION PROJECTS",
    "pj_hosp4": "MAJOR RESTAURANT PROJECTS",
    "pj_ind": "MAJOR INDUSTRIAL PROJECTS",
    "pj_mfg": "MAJOR MANUFACTURING PROJECTS",
    "pj_res1": "MAJOR RESIDENTIAL PROJECTS",
    "pj_res2": "MAJOR HIGH RISE PROJECTS",
    "pj_pune1": "MAJOR PUNE PROJECTS", "pj_pune3b": "MAJOR PUNE PROJECTS", "pj_pune3": "MAJOR PUNE PROJECTS",
    "pj_vrv": "MAJOR VRV PROJECTS", "pj_vrv_2": "MAJOR VRV PROJECTS",
}
for key, text in HEAD.items():
    snips[key] = re.sub(r'<h2 class="ss-head">.*?</h2>', '<h2 class="ss-head"><span class="is-b">' + text + "</span></h2>", snips[key], count=1, flags=re.S)

app = app[:m.start(2)] + json.dumps(snips, ensure_ascii=False).replace("</", "<\\/") + app[m.end(2):]
open(APP, "w", encoding="utf-8").write(app)
print(changed, "cards rewritten")
