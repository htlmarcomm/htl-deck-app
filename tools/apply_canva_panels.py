"""Left-panel photos of the project slides, taken from the Canva deck
"NISHI NEW HTL PROFILE 2027" (clean crops of the photo only, no text).
Run after tools/apply_profile_deck_2027.py:  python tools/apply_canva_panels.py
Slides not listed keep the photo from the reviewed preview."""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "src", "frontend", "app.html")

PHOTO = {
    "newwins": "/media/04a7cb5d7c35437c.jpg",     # Canva p11  New Wins
    "dcnew": "/media/73e365e5d00b3825.jpg",       # Canva p12  New Win DC Projects
    "mep": "/media/0d759d72efa94e82.jpg",         # Canva p15-16  MEP
    "cre": "/media/8278f31381459ad7.jpg",         # Canva p17-19  CRE
    "dcmajor": "/media/92bc5ecbebca9031.jpg",     # Canva p20  DC
    "highrise": "/media/5f5580fd923e03ce.jpg",    # Canva p21  High Rise
    "industrial": "/media/c198743631b4f8bd.jpg",  # Canva p22-23  Industrial
    "bangalore": "/media/9f57481a2a574b0c.jpg",   # Canva p26
    "hyderabad": "/media/b1f9e516b95fd230.jpg",   # Canva p27
    "tamilnadu": "/media/cee5ebc9df66346b.jpg",   # Canva p28-29
}
SLIDES = {
    "pj_newwins": "newwins", "pj_dcnew": "dcnew", "pj_dcmajor": "dcmajor",
    "pj_mep1": "mep", "pj_mep2": "mep",
    "pj_cre1": "cre", "pj_cre2": "cre", "pj_bfsi1": "cre", "pj_bfsi2": "cre", "pj_bfsi3": "cre",
    "pj_res2": "highrise", "pj_ind": "industrial", "pj_mfg": "industrial",
    "pj_south1": "tamilnadu", "pj_south2": "tamilnadu", "pj_south3": "tamilnadu",
    "pj_south4": "hyderabad", "pj_south5": "bangalore",
}

app = open(APP, encoding="utf-8").read()
m = re.search(r'(<script id="all-snippets-data" type="application/json">)(.*?)(</script>)', app, re.S)
snips = json.loads(m.group(2))
for key, ph in SLIDES.items():
    h, n = re.subn(r'(<div class="pjx-panel[^"]*" style="background-image:url\()[^)]*(\))', r"\g<1>" + PHOTO[ph] + r"\g<2>", snips[key], count=1)
    if not n:
        raise SystemExit("no panel on " + key)
    snips[key] = h
# light photos (DC server hall) need a darker top so the white heading stays readable
LIGHT = {"pj_dcmajor"}
for key in LIGHT:
    snips[key] = snips[key].replace('class="pjx-panel" style=', 'class="pjx-panel pjx-panel--light" style=', 1)
app = app[:m.start(2)] + json.dumps(snips, ensure_ascii=False).replace("</", "<\\/") + app[m.end(2):]
RULE = ".real-scope .pjx .pjx-panel.pjx-panel--light::after{background:linear-gradient(180deg, rgba(0,0,0,.62) 0%, rgba(0,0,0,.3) 40%, rgba(0,0,0,.08) 100%);}"
if RULE not in app:
    i = app.index('<style id="profile-deck-2027">')
    j = app.index("</style>", i)
    app = app[:j] + RULE + "\n" + app[j:]
open(APP, "w", encoding="utf-8").write(app)
print(len(SLIDES), "panels updated")
