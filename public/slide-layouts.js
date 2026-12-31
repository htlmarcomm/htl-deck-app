/* Slide layouts for the "+" between slides (like PowerPoint's layout picker).
   Besides a blank slide, a deck can get an empty project slide in the house layout:
     - 6 projects  (3 x 2, like "Major BFSI Projects")
     - 4 projects  (one row of 4, like "Major South Projects")
   Covers (title pages like the 2027 profiles): HTL Profile, DC, Industrial, MEP, and an
   empty template - title and line under it are editable, the big photo can be changed.
   Each project layout comes with the photo panel, heading, segment label, "PROJECTS" caption and empty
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

  // Cover / title layouts (from the 2027 profile covers). Text is editable, the big photo
  // can be changed ("Change photo"), the 30th anniversary | HTL lockup sits top right.
  var LOCKUP = "/media/daab99783c63a3b0.png";
  var COVERS = {
    cover_hotel: { label: "Cover - HTL Profile", title: "HTL PROFILE", note: "hotel photo", thumb: "/media/9cf560aff35f6f05.jpg",
      photo: { src: "/media/97cda593b6d720d1.jpg", x: 22, y: 295, w: 1236, h: 425 }, lock: { x: 918, y: 37, w: 311 },
      head: { x: 46, y: 165, fs: 79, lh: 1, html: '<span class="is-b">HTL</span> <span class="is-l">PROFILE</span>' },
      sub: { x: 44, y: 255, text: "Building on a proven relationship. Expanding from HVAC to Integrated MEP." } },
    cover_dc: { label: "Cover - HTL DC Profile", title: "HTL DC PROFILE", note: "data centre photo", thumb: "/media/fdaddcdff8744897.jpg",
      photo: { src: "/media/bafc4d6ca9e651e7.jpg", x: 56, y: 195, w: 1167, h: 525 }, lock: { x: 845, y: 67, w: 377 },
      head: { x: 76, y: 69, fs: 69, lh: 1, html: '<span class="is-b">HTL DC</span> <span class="is-l">PROFILE</span>' } },
    cover_ind: { label: "Cover - HTL Industrial Profile", title: "HTL INDUSTRIAL PROFILE", note: "industrial photo", thumb: "/media/c599abb4f5703618.jpg",
      photo: { src: "/media/cd6680ff735a2b34.jpg", x: 56, y: 293, w: 1167, h: 427 }, lock: { x: 845, y: 67, w: 377 },
      head: { x: 47, y: 84, fs: 80, lh: 0.91, html: '<span class="is-b">HTL</span><br><span class="is-l">INDUSTRIAL PROFILE</span>' } },
    cover_mep: { label: "Cover - HTL MEP Profile", title: "HTL MEP PROFILE", note: "office photo", thumb: "/media/e5c8c1f86f4989ae.jpg",
      photo: { src: "/media/2c1ebeb1b7b9d3e2.jpg", x: 44, y: 292, w: 1236, h: 428, r: "14px 0 0 0" }, lock: { x: 918, y: 37, w: 311 },
      head: { x: 47, y: 84, fs: 80, lh: 0.91, html: '<span class="is-b">HTL</span><br><span class="is-l">MEP PROFILE</span>' },
      sub: { x: 44, y: 240, text: "Building on a proven relationship. Expanding from HVAC to Integrated MEP." } },
    cover_blank: { label: "Cover - template", title: "Blank cover", note: "your own photo and title", thumb: "/media/d8edb88e0f1a6374.jpg",
      photo: { src: "/media/8aabaa693eb11575.jpg", x: 57, y: 293, w: 1167, h: 427, empty: true }, lock: { x: 845, y: 67, w: 377 },
      head: { x: 47, y: 84, fs: 80, lh: 1, html: '<span class="is-b">HTL</span> <span class="is-l">PROFILE</span>' } }
  };
  function coverHTML(id) {
    var C = COVERS[id], P = C.photo, H = C.head;
    return '<section class="cov ss-flow2" data-block="layout_' + id + '" style="background:#fff;">' +
      '<div class="cov-ph" style="position:absolute;left:' + P.x + 'px;top:' + P.y + 'px;width:' + P.w + 'px;height:' + P.h + 'px;border-radius:' + (P.r || "14px 14px 0 0") +
        ';background-image:url(&quot;' + P.src + '&quot;);background-size:cover;background-position:center;"' + (P.empty ? ' title="Point here and use Change photo"' : "") + '></div>' +
      '<img class="cov-lock" src="' + LOCKUP + '" alt="30th Anniversary | HTL" style="position:absolute;left:' + C.lock.x + 'px;top:' + C.lock.y + 'px;width:' + C.lock.w + 'px;height:auto;">' +
      '<h2 class="cov-t" style="position:absolute;left:' + H.x + 'px;top:' + H.y + 'px;margin:0;font-family:var(--font-heading);font-size:' + H.fs + 'px;line-height:' + H.lh +
        ';text-transform:uppercase;letter-spacing:0;color:#111;white-space:nowrap;">' + H.html + '</h2>' +
      (C.sub ? '<p class="cov-s" style="position:absolute;left:' + C.sub.x + 'px;top:' + C.sub.y + 'px;margin:0;font-family:var(--font-text, var(--font-body));font-size:17px;line-height:1.3;color:#111;">' + C.sub.text + '</p>' : "") +
      '</section>';
  }

  /* ---- covers saved by Creators ("Save as a new cover") ---- */
  var SAVED = [];                                   // [{id, title, html}]
  function isCreator() { return (window.__HTL_USER__ || {}).role === "creator"; }
  function db() { return window.claude && window.claude.use ? window.claude.use("db") : Promise.reject(new Error("no db")); }
  function loadSaved() {
    return db().then(function (d) { return d.collection("covers").get(); }).then(function (snap) {
      SAVED = snap.docs.map(function (x) { var v = x.data() || {}; return { id: x.id, title: v.title || "Cover", html: v.html || "", at: v.created_at || "" }; })
        .filter(function (c) { return c.html; })
        .sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
      return SAVED;
    }).catch(function () { return SAVED; });
  }
  loadSaved();
  function savedIcon(c) {
    // a tiny live copy of the saved cover
    return '<span class="cov-ic cov-ic--live" aria-hidden="true"><span class="thumb-stage real-scope" style="display:block">' + c.html + "</span></span>";
  }
  function isCoverSlide(i) {
    var el = document.querySelector('#wsLeft .ws-slide[data-index="' + i + '"] [data-block^="layout_cover"]');
    return !!el;
  }
  function saveCover(i, title) {
    var snap = window.HTLDeck && window.HTLDeck.slides ? window.HTLDeck.slides()[i] : null;
    if (!snap || !snap.html) return Promise.reject(new Error("Could not read this slide"));
    var id = "cv_" + rid();
    return db().then(function (d) {
      return d.doc("covers/" + id).set({ title: title, html: snap.html, created_by: (window.__HTL_USER__ || {}).username || "", created_at: new Date().toISOString() });
    }).then(loadSaved);
  }
  function deleteCover(id) {
    return db().then(function (d) { return d.doc("covers/" + id).delete(); }).then(loadSaved);
  }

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
    var saved = /^saved:/.test(id) ? SAVED.find(function (c) { return "saved:" + c.id === id; }) : null;
    if ((!LAYOUTS[id] && !COVERS[id] && !saved) || typeof WORKSPACE_SLIDES === "undefined") return;
    var html = saved ? saved.html : COVERS[id] ? coverHTML(id) : layoutHTML(id);
    var key = "tpl_" + (saved ? "cover" : id) + "_" + rid();          // its own key: edits stay in this deck
    if (typeof ALL_SNIPPETS !== "undefined") ALL_SNIPPETS[key] = html;
    WORKSPACE_SLIDES.splice(after + 1, 0, { key: key, label: saved ? "Cover - " + saved.title : (LAYOUTS[id] || COVERS[id]).label, kind: "static", slots: [], html: html });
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

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function coverIcon(id) {
    return '<img class="cov-ic" src="' + COVERS[id].thumb + '" alt="" aria-hidden="true">';
  }

  var css = document.createElement("style");
  css.textContent =
    ".add-menu .add-menu__group{font-size:.66rem; font-weight:700; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); padding:8px 12px 2px;}" +
    ".add-menu .add-menu__layouts{display:flex; gap:6px; padding:4px 6px 6px;}" +
    ".add-menu .add-menu__layouts button{display:flex; flex-direction:column; align-items:center; gap:5px; padding:8px 6px; flex:1; text-align:center;}" +
    ".add-menu .add-menu__layouts--covers{flex-wrap:wrap;} .add-menu .add-menu__layouts--covers button{flex:1 1 calc(33% - 6px); max-width:calc(33.4% - 4px);}" +
    ".add-menu .cov-ic{display:block; width:112px; height:63px; object-fit:cover; border:1px solid #cfcac2; border-radius:3px; background:#fff;}" +
    ".add-menu .add-menu__layouts--covers button strong{font-size:.7rem; letter-spacing:.01em;}" +
    ".add-menu .cov-ic--live{position:relative; overflow:hidden; pointer-events:none;}" +
    ".add-menu .cov-ic--live > .thumb-stage{position:absolute; left:0; top:0; width:1280px; height:720px; transform:scale(0.0875); transform-origin:0 0; background:#fff; --slide-w:1280px; --slide-h:720px;}" +
    ".add-menu .cov-ic--live .thumb-stage span{display:inline; font-size:inherit; color:inherit; margin:0;}" +
    ".add-menu .cov-ic--live > .thumb-stage > section{position:relative; width:1280px !important; height:720px !important; overflow:hidden;}" +
    ".add-menu .cov-saved{position:relative;}" +
    ".add-menu .cov-del{position:absolute; top:2px; right:4px; width:20px; height:20px; border-radius:50%; background:rgba(17,17,17,.75); color:#fff; font-style:normal; font-size:14px; line-height:20px; text-align:center; display:none; cursor:pointer;}" +
    ".add-menu .cov-saved:hover .cov-del{display:block;}" +
    ".cov-save-sec .cov-row{display:flex; gap:8px; flex-wrap:wrap; align-items:center;}" +
    ".cov-save-sec input{flex:1; min-width:140px; padding:7px 9px; border:1px solid var(--line-strong); border-radius:8px; font:inherit; font-size:.86rem; background:var(--surface); color:var(--ink);}" +
    ".cov-save-sec .cov-msg{font-size:.8rem; margin-top:6px; min-height:1em; color:var(--muted);}" +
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
          '<button type="button" data-layout="projects4">' + icon("projects4") + "<strong>4 projects</strong><span>one row of 4</span></button></div>" +
          '<div class="add-menu__group">Covers</div><div class="add-menu__layouts add-menu__layouts--covers">' +
          Object.keys(COVERS).map(function (k) {
            var C = COVERS[k];
            return '<button type="button" data-layout="' + k + '">' + coverIcon(k) + "<strong>" + C.title + "</strong><span>" + C.note + "</span></button>";
          }).join("") +
          SAVED.map(function (c) {
            return '<button type="button" data-layout="saved:' + esc(c.id) + '" class="cov-saved">' + savedIcon(c) + "<strong>" + esc(c.title) + "</strong><span>saved cover</span>" +
              (isCreator() ? '<i class="cov-del" data-cov-del="' + esc(c.id) + '" title="Remove this saved cover from the menu">&times;</i>' : "") + "</button>";
          }).join("") + "</div>";
        if (blank) blank.remove();
        n.appendChild(row);
        var top = parseFloat(n.style.top) || 0, h = n.offsetHeight;
        if (top + h > window.innerHeight - 8) n.style.top = Math.max(8, window.innerHeight - h - 8) + "px";
      });
    });
  }).observe(document.body, { childList: true });

  document.addEventListener("click", function (e) {
    var del = e.target.closest(".add-menu [data-cov-del]");
    if (del) {
      e.stopPropagation(); e.preventDefault();
      var c = SAVED.find(function (x) { return x.id === del.getAttribute("data-cov-del"); });
      if (!c || !window.confirm('Remove the saved cover "' + c.title + '" from the menu? Decks that already use it keep their slide.')) return;
      var btn = del.closest("button");
      deleteCover(c.id).then(function () { if (btn) btn.remove(); }).catch(function (err) { alert("Could not remove it: " + (err && (err.message || err.code) || "error")); });
      return;
    }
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

  /* ---- right-hand panel on a cover: "Save as a new cover" (Creators) ---- */
  function coverPanel() {
    var right = document.getElementById("wsRight");
    if (!right || !isCreator() || typeof wsActiveIndex === "undefined") return;
    var old = right.querySelector(".cov-save-sec");
    if (old) old.remove();
    var i = wsActiveIndex;
    if (!isCoverSlide(i)) return;
    var head = document.querySelector('#wsLeft .ws-slide[data-index="' + i + '"] .cov-t');
    var guess = head ? head.textContent.replace(/\s+/g, " ").trim() : "";
    var sec = document.createElement("div");
    sec.className = "ws-section cov-save-sec";
    sec.innerHTML = '<h5>Save as a new cover</h5>' +
      '<p class="ws-empty-note">Adds this cover, with your photo and text, to Covers in the + menu for everyone. The 5 standard covers stay as they are.</p>' +
      '<div class="cov-row"><input type="text" maxlength="40" placeholder="Name in the menu" value="' + esc(guess) + '">' +
      '<button type="button" class="btn btn--sm">Save as cover</button></div><div class="cov-msg"></div>';
    var mv = right.querySelector(".mv-sec");
    if (mv && mv.nextSibling) right.insertBefore(sec, mv.nextSibling); else right.appendChild(sec);
    var inp = sec.querySelector("input"), btn = sec.querySelector("button"), msg = sec.querySelector(".cov-msg");
    btn.addEventListener("click", function () {
      var title = inp.value.trim();
      if (!title) { msg.textContent = "Give it a name first."; inp.focus(); return; }
      btn.disabled = true; msg.textContent = "Saving…";
      // let any photo still uploading finish first
      setTimeout(function () {
        saveCover(i, title).then(function () { msg.textContent = '"' + title + '" is now in Covers in the + menu.'; })
          .catch(function (err) { msg.textContent = "Could not save: " + (err && (err.message || err.code) || "error"); })
          .then(function () { btn.disabled = false; });
      }, 300);
    });
  }
  var _rwr = window.renderWsRight;
  if (_rwr) window.renderWsRight = function () {
    var r = _rwr.apply(this, arguments);
    try { coverPanel(); } catch (e) { if (window.console) console.warn(e); }
    return r;
  };
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".ws-add-slide-btn")) loadSaved(); }, true);

  window.HTLLayouts = { insert: insert, html: layoutHTML, cover: coverHTML };
})();
