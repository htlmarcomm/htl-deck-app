"""Two finishing touches on the Master Profile Deck (run after the other two tools):
  1. project slides: a category / location label at the bottom-left of the photo panel,
     as in the Canva deck ("TAMIL NADU", "CRE", "MEP" ...). Editable text like the heading.
  2. footer logo: the transparent HTL logo (no white box) instead of the JPG;
     the red Mission / Vision / Values panel gets the all-white version.
Usage:  python tools/apply_panel_labels_logo.py   (safe to run again)"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "src", "frontend", "app.html")

LOGO_OLD = "/media/a18705566cb26d29.jpg"
LOGO = "/media/93a2a878aee6091e.png"          # transparent, from the Thank You slide's logo
LOGO_WHITE = "/media/fc08bd5c7e0c1605.png"    # same, all white (for red / dark panels)
WHITE_LOGO_SLIDES = {"mission_vision_values"}

LABEL = {
    "major_projects_segment_hospitals": "HOSPITALS",
    "pj_bfsi1": "BFSI", "pj_bfsi2": "BFSI", "pj_bfsi3": "BFSI",
    "pj_cre1": "CRE", "pj_cre2": "CRE",
    "pj_dcnew": "DC", "pj_dcmajor": "DC",
    "pj_edu": "EDUCATION",
    "pj_hosp1": "HOSPITALITY", "pj_hosp2": "HOSPITALITY", "pj_hosp3": "HOSPITALITY", "pj_hosp4": "HOSPITALITY",
    "pj_ind": "INDUSTRIAL", "pj_mfg": "MANUFACTURING",
    "pj_res1": "LUXURY RESIDENTIAL", "pj_res2": "HIGH RISE",
    "pj_south1": "TAMIL NADU", "pj_south2": "TAMIL NADU", "pj_south3": "TAMIL NADU",
    "pj_south4": "HYDERABAD", "pj_south5": "BANGALORE",
    "pj_pune1": "PUNE", "pj_pune3b": "PUNE", "pj_pune3": "PUNE",
    "pj_mep1": "MEP", "pj_mep2": "MEP",
    "pj_vrv": "VRV", "pj_vrv_2": "VRV",
}

CSS = (
    "/* panel label, bottom-left of the photo panel (as in the Canva deck) */\n"
    ".real-scope .pjx .pjx-tag{position:absolute; left:var(--m-left); bottom:calc(var(--m-bottom) + 12px); z-index:2; margin:0;"
    " max-width:calc(var(--pjx-panel-w) - var(--m-left) - 24px); font-family:var(--font-heading); font-size:var(--fs-panel-heading);"
    " line-height:1.05; font-weight:700; letter-spacing:0; text-transform:uppercase; color:#fff; text-shadow:0 1px 3px rgba(0,0,0,.45);}\n"
    ".real-scope .pjx .pjx-panel::before{content:\"\"; position:absolute; left:0; right:0; bottom:0; height:45%;"
    " background:linear-gradient(0deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,0) 100%);}\n"
)

app = open(APP, encoding="utf-8").read()
m = re.search(r'(<script id="all-snippets-data" type="application/json">)(.*?)(</script>)', app, re.S)
snips = json.loads(m.group(2))
order = json.loads(re.search(r"var PROFILE_DECK_KEYS = (\[[^\]]*\])", app).group(1))

for key in order:
    h = snips[key]
    h = h.replace(LOGO_OLD, LOGO_WHITE if key in WHITE_LOGO_SLIDES else LOGO)
    if key in LABEL:
        h = re.sub(r'<p class="pjx-tag">.*?</p>', "", h)
        h = h.replace("</h2>", '</h2><p class="pjx-tag">' + LABEL[key] + "</p>", 1)
    snips[key] = h

app = app[:m.start(2)] + json.dumps(snips, ensure_ascii=False).replace("</", "<\\/") + app[m.end(2):]
if "pjx-tag{" not in app:
    i = app.index('<style id="profile-deck-2027">')
    j = app.index("</style>", i)
    app = app[:j] + CSS + app[j:]
open(APP, "w", encoding="utf-8").write(app)
print(len(LABEL), "panel labels;", len(order), "slides checked for the logo")
