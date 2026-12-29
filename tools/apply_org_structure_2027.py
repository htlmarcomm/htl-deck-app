"""Replace the Org Structure slide (pj_orgstructure) with the Dec 2026 layout:
Leadership -> Management Team -> three function columns.

Coordinates come from the approved 1600 x 900 design, scaled by 0.8 to the
slide's 1280 x 720 layout. Re-runnable: it rebuilds the slide each time.
"""
import json, re, pathlib

APP = pathlib.Path(__file__).resolve().parents[1] / "src" / "frontend" / "app.html"
S = 0.8
MARK = 'data-rev="org-2026-12"'

M = "/media/"
PHOTO = {
    "Lavinder Duggal": "9be965dae6cd8472.jpg", "Bhupinder Duggal": "ec7e95b8758a6ba8.jpg",
    "Harkirat Duggal": "42a07f08dcc12c43.jpg", "Vishal Jadhav": "d9e24f26128215ef.jpg",
    "Ashok Nayak": "2036e919de58fd5e.jpg", "Jasraj Chauhan": "7f544018bef065bc.jpg",
    "Sachin Baraskar": "1c0840f617ef5b08.jpg", "Shyam Das": "a139a6950a67f640.jpg",
    "Vigheshwar Durairaj": "cec1d6daa4ed5498.jpg", "Lalita Palankar": "f1fdab75223acf61.jpg",
    "Kunal Pandirkar": "353f10d5e11e6c6e.jpg", "Shiv Kumar": "c3daffc83a52f27d.jpg",
    "Sanjay Panchal": "9e70607aa50cab90.jpg", "Dharmendra Tambe": "48943f7e34b4d7a2.jpg",
    "Sandeep Tyagi": "a0295c0ba3fabb20.jpg", "Anita": "c01c396e74b5c706.jpg",
    "Minal Mahtre": "515b4b6b779b376d.jpg",
}

# (name, role, centre x, photo top, photo w, photo h) in design pixels
PEOPLE = [
    ("Lavinder Duggal", "Founder &amp; MD", 748, 97, 106, 90),
    ("Bhupinder Duggal", "President", 1008, 97, 106, 90),
    ("Harkirat Duggal", "Business Strategist &amp; International Markets", 443, 280, 106, 91),
    ("Vishal Jadhav", "National Director", 878, 280, 106, 91),
    ("Ashok Nayak", "Director", 1313, 280, 106, 91),
    ("Jasraj Chauhan", "VP &ndash; Sales &amp; Key Accounts", 306, 467, 126, 108),
    ("Sachin Baraskar", "National MEP Head", 534, 467, 126, 108),
    ("Shyam Das", "Head &ndash; Testing &amp;<br>Commissioning", 715, 467, 126, 108),
    ("Vigheshwar Durairaj", "Regional Head &ndash; South,<br>Projects &amp; Operations", 896, 467, 126, 108),
    ("Lalita Palankar", "Head &ndash; Procurement", 1113, 467, 126, 108),
    ("Kunal Pandirkar", "Head &ndash;<br>Digital Transformation", 1294, 467, 126, 108),
    ("Shiv Kumar", "Head &ndash; Service", 1475, 467, 126, 108),
    ("Sanjay Panchal", "AGM &ndash; Design", 534, 660, 126, 108),
    ("Dharmendra Tambe", "General Manager &ndash;<br>IBMS &amp; ELV", 715, 660, 126, 108),
    ("Sandeep Tyagi", "General Manager Projects", 896, 660, 126, 108),
    ("Anita", "Head &ndash; Administration", 1113, 660, 126, 108),
    ("Minal Mahtre", "Assistant VP &ndash;<br>Human Resources", 1294, 660, 126, 108),
]

# connector lines: (x, y, w, h) in design pixels
LINES = [
    (801, 142, 154, 2),     # between the two leaders
    (877, 142, 2, 94),      # down to "Management team"
    (877, 258, 2, 12),      # label to the bar
    (443, 269, 871, 2),     # bar over the management team
    (442, 269, 2, 11), (877, 269, 2, 11), (1312, 269, 2, 11),
]

px = lambda v: f"{round(v * S, 1):g}px"


def person(name, role, cx, top, w, h):
    box_w = 230 if len(role) > 34 and "<br>" not in role else 170
    return (f'<div class="og2-p" style="left:{px(cx - box_w / 2 / S)};top:{px(top)};width:{box_w}px">'
            f'<div class="og2-ph" style="width:{px(w)};height:{px(h)};background-image:url({M}{PHOTO[name]})"></div>'
            f'<p class="og2-n">{name}</p><p class="og2-r">{role}</p></div>')


def build():
    h = [f'<section class="og2 og3 ss-flow2" data-block="pj_orgstructure" {MARK}>',
         '<h2 class="ss-head ss-head--2l"><span class="is-b">Org</span><br><span class="is-l">Structure</span></h2>',
         f'<p class="og3-t" style="left:{px(878 - 150)};top:{px(70)}">Leadership</p>',
         f'<p class="og3-t" style="left:{px(878 - 150)};top:{px(238)}">Management Team</p>']
    for x, y, w, ht in LINES:
        h.append(f'<i class="og3-ln" style="left:{px(x)};top:{px(y)};width:{px(w)};height:{px(ht)}"></i>')
    h.append(f'<div class="og3-band" style="left:{px(183)};top:{px(423)};width:{px(1390)};height:{px(32)}">'
             f'<span style="left:{px(12)}">Sales &amp; Business Development</span>'
             f'<span class="is-c" style="left:{px(716 - 183)}">Project &amp; Technical Leadership</span>'
             f'<span class="is-c" style="left:{px(1294 - 183)}">Centralised &amp; Shared Functions</span></div>')
    for x in (430, 1005):
        h.append(f'<i class="og3-ln og3-sep" style="left:{px(x)};top:{px(455)};width:1px;height:{px(402)}"></i>')
    h += [person(*p) for p in PEOPLE]
    h.append('<footer class="ss-foot"><span class="ss-pn"></span><img class="ss-logo" src="/media/93a2a878aee6091e.png" alt="HTL"></footer></section>')
    return "".join(h)


CSS = """<style id="org-structure-2027">
.real-scope .og3 .og3-t{position:absolute; width:240px; margin:0; text-align:center; font-family:var(--font-heading); font-size:13px; font-weight:700; color:#111; text-transform:uppercase; letter-spacing:.01em;}
.real-scope .og3 .og3-ln{position:absolute; display:block; background:#8f8f8f;}
.real-scope .og3 .og3-sep{background:#d4d4d4;}
.real-scope .og3 .og3-band{position:absolute; background:#e3e2e2;}
.real-scope .og3 .og3-band span{position:absolute; top:0; line-height:25.6px; font-family:var(--font-heading); font-size:11.5px; font-weight:700; color:#222; text-transform:uppercase; white-space:nowrap;}
.real-scope .og3 .og3-band span.is-c{transform:translateX(-50%);}
.real-scope .og3 .og2-p{text-align:center;}
.real-scope .og3 .og2-ph{border-radius:7px;}
.real-scope .og3 .og2-n{margin:5px 0 1px; font-size:11.5px;}
.real-scope .og3 .og2-r{font-size:8.6px; line-height:1.3; color:#444;}
</style>"""


def main():
    s = APP.read_text(encoding="utf8")
    m = re.search(r'(<script id="all-snippets-data" type="application/json">)(.*?)(</script>)', s, re.S)
    data = json.loads(m.group(2))
    data["pj_orgstructure"] = build()
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    s = s[:m.start(2)] + payload + s[m.end(2):]
    s = re.sub(r'<style id="org-structure-2027">.*?</style>\n?', "", s, flags=re.S)
    s = s.replace("</head>", CSS + "\n</head>", 1)
    APP.write_text(s, encoding="utf8")
    print("org structure slide replaced")


if __name__ == "__main__":
    main()
