/* Slide layouts for the "+" between slides (like PowerPoint's layout picker).
   Besides a blank slide, a deck can get an empty project slide in the house layout:
     - 6 projects  (3 x 2, like "Major BFSI Projects")
     - 4 projects  (one row of 4, like "Major South Projects")
   Each comes with the photo panel, heading, segment label, "PROJECTS" caption and empty
   cards. Everything is edited like any other project slide: click text to change it,
   point at a photo to change it, add projects from the Project list or remove cards.
   Slides made from a layout belong to their deck only (never shared to other decks). */
(function () {
  "use strict";
  if (!window.__HTL_USER__ || window.__HTL_SHARE_TOKEN__) return;

  // square, text in the middle: reads in both the wide (6) and tall (4) photo boxes
  var PLACEHOLDER = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Crect width='300' height='300' fill='%23e8e5df'/%3E%3Ctext x='150' y='146' font-family='Arial' font-size='17' fill='%23938c80' text-anchor='middle'%3EPoint here, then%3C/text%3E%3Ctext x='150' y='168' font-family='Arial' font-size='17' fill='%23938c80' text-anchor='middle'%3EChange photo%3C/text%3E%3C/svg%3E";
  var LOGO = "/media/93a2a878aee6091e.png";

  var LAYOUTS = {
    projects6: { label: "Projects - 6", cols: 3, rows: 2, cards: 6, panel: "/media/8278f31381459ad7.jpg",
                 title: "6 projects", note: "3 across, 2 rows - like Major BFSI Projects" },
    projects4: { label: "Projects - 4", cols: 4, rows: 1, cards: 4, panel: "/media/0d759d72efa94e82.jpg",
                 title: "4 projects", note: "one row of 4 - like Major South Projects" }
  };

  function rid() { return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }

  function card() {
    return '<article class="pjx-card"><div class="pjx-ph" style="background-image:url(&quot;' + PLACEHOLDER + '&quot;)"></div>' +
      '<div class="pjx-tx"><p class="t-caption is-b pjx-nm">Project name</p><p class="t-caption pjx-lc">Location</p></div>' +
      '<i class="pjx-rule"></i><div class="pjx-kv">' +
      '<p class="t-caption"><span class="ss-k">AREA:</span><span class="ss-v">&mdash;</span></p>' +
      '<p class="t-caption"><span class="ss-k">SCOPE:</span><span class="ss-v">&mdash;</span></p></div></article>';
  }

  function layoutHTML(id) {
    var L = LAYOUTS[id], cards = "";
    for (var i = 0; i < L.cards; i++) cards += card();
    return '<section class="pjx pjx--r' + L.rows + ' pjx--c' + L.cols + ' ss-flow2" data-block="layout_' + id + '">' +
      '<div class="pjx-panel" style="background-image:url(' + L.panel + ')"></div>' +
      '<h2 class="ss-head"><span class="is-b">MAJOR PROJECTS</span></h2>' +
      '<p class="pjx-tag">SEGMENT</p>' +
      '<p class="pjx-label t-caption">PROJECTS</p>' +
      '<div class="pjx-grid" style="--cols:' + L.cols + ';--rows:' + L.rows + ';">' + cards + "</div>" +
      '<footer class="ss-foot"><span class="ss-pn"></span><img class="ss-logo" src="' + LOGO + '" alt="HTL"></footer></section>';
  }

  function insert(after, id) {
    if (!LAYOUTS[id] || typeof WORKSPACE_SLIDES === "undefined") return;
    var html = layoutHTML(id);
    var key = "tpl_" + id + "_" + rid();          // its own key: edits stay in this deck
    if (typeof ALL_SNIPPETS !== "undefined") ALL_SNIPPETS[key] = html;
    WORKSPACE_SLIDES.splice(after + 1, 0, { key: key, label: LAYOUTS[id].label, kind: "static", slots: [], html: html });
    window.wsBuilt = false;
    if (typeof wsBuilt !== "undefined") wsBuilt = false;
    initWorkspace();
    if (window.selectWsSlide) selectWsSlide(after + 1);
    var el = document.querySelector('#wsLeft .ws-slide[data-index="' + (after + 1) + '"]');
    if (el) el.scrollIntoView({ block: "center" });
    if (window.markAutosaveDirty) markAutosaveDirty();
  }

  // small picture of each layout for the "+" menu
  function icon(id) {
    var L = id ? LAYOUTS[id] : null, s = '<svg viewBox="0 0 64 36" width="64" height="36" aria-hidden="true"><rect x=".5" y=".5" width="63" height="35" rx="2" fill="#fff" stroke="#cfcac2"/>';
    if (!L) return s + "</svg>";
    var pw = L.cols === 3 ? 24 : 16, x0 = pw + 4, w = 64 - x0 - 3, gap = 2, cw = (w - gap * (L.cols - 1)) / L.cols;
    s += '<rect x="1" y="1" width="' + pw + '" height="34" fill="#6d7a86"/><rect x="' + x0 + '" y="4" width="' + w + '" height=".8" fill="#e5222a"/>';
    for (var r = 0; r < L.rows; r++) for (var c = 0; c < L.cols; c++) {
      var y = L.rows === 1 ? 12 : 8 + r * 13, h = L.rows === 1 ? 12 : 7;
      s += '<rect x="' + (x0 + c * (cw + gap)).toFixed(1) + '" y="' + y + '" width="' + cw.toFixed(1) + '" height="' + h + '" fill="#c9c4bb"/>' +
           '<rect x="' + (x0 + c * (cw + gap)).toFixed(1) + '" y="' + (y + h + 1.5) + '" width="' + (cw * .7).toFixed(1) + '" height="1.6" fill="#8b857c"/>';
    }
    return s + "</svg>";
  }

  var css = document.createElement("style");
  css.textContent =
    ".add-menu .add-menu__group{font-size:.66rem; font-weight:700; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); padding:8px 12px 2px;}" +
    ".add-menu .add-menu__layouts{display:flex; gap:6px; padding:4px 6px 6px;}" +
    ".add-menu .add-menu__layouts button{display:flex; flex-direction:column; align-items:center; gap:5px; padding:8px 6px; flex:1; text-align:center;}" +
    ".add-menu .add-menu__layouts button strong{font-size:.76rem;} .add-menu .add-menu__layouts button span{font-size:.66rem; margin:0;}";
  document.head.appendChild(css);

  // table-slide.js builds the "+" menu; add the layout row to it when it opens
  new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (!(n instanceof HTMLElement) || !n.classList.contains("add-menu") || n.querySelector(".add-menu__layouts")) return;
        var blank = n.querySelector('[data-add="blank"]');
        var row = document.createElement("div");
        row.innerHTML = '<div class="add-menu__group">Layouts</div><div class="add-menu__layouts">' +
          '<button type="button" data-layout="blank">' + icon(null) + "<strong>Blank</strong><span>text, photos, graphs</span></button>" +
          '<button type="button" data-layout="projects6">' + icon("projects6") + "<strong>6 projects</strong><span>3 across, 2 rows</span></button>" +
          '<button type="button" data-layout="projects4">' + icon("projects4") + "<strong>4 projects</strong><span>one row of 4</span></button></div>";
        if (blank) blank.remove();
        n.appendChild(row);
        var top = parseFloat(n.style.top) || 0, h = n.offsetHeight;
        if (top + h > window.innerHeight - 8) n.style.top = Math.max(8, window.innerHeight - h - 8) + "px";
      });
    });
  }).observe(document.body, { childList: true });

  document.addEventListener("click", function (e) {
    var b = e.target.closest(".add-menu [data-layout]");
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    var menu = b.closest(".add-menu");
    var after = menu ? +menu.getAttribute("data-after") : NaN;
    var id = b.getAttribute("data-layout");
    if (menu) menu.remove();
    if (isNaN(after)) return;
    if (id === "blank") wsInsertCustomSlideAt(after); else insert(after, id);
  }, true);

  window.HTLLayouts = { insert: insert, html: layoutHTML };
})();
