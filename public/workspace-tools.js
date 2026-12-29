/* Edit slides:
   1) Undo / Redo - buttons beside the zoom controls (and Ctrl+Z / Ctrl+Y). Every change to the deck is
      remembered (up to 40 steps); Undo puts the whole deck back the way it was.
   2) Logo / image upload - "Add a logo or image" in the right-hand panel puts a picture on the slide you
      are looking at. Drag it to move it, drag its corner to resize it, x to remove it.
   3) Client logo - the Title Page gets a "+ Client logo" spot in its top-right corner (editing only) and a
      "Client logo" button in the right-hand panel. The logo lands in that corner and can be moved and resized. */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ------------------------------------------------------------ styles (also needed by the share page) */
  var st = document.createElement("style");
  st.textContent =
    ".ws-ovl{position:absolute; z-index:30; line-height:0; box-sizing:border-box;}" +
    ".ws-ovl > img{display:block; width:100%; height:auto; max-width:none; pointer-events:none; user-select:none; -webkit-user-drag:none;}" +
    ".ws-slide .ws-ovl{cursor:move; outline:1.5px dashed transparent; outline-offset:2px; touch-action:none;}" +
    ".ws-slide .ws-ovl:hover, .ws-slide .ws-ovl.is-dragging{outline-color:#ef4444;}" +
    ".ws-ovl-del{position:absolute; top:-12px; right:-12px; width:26px; height:26px; border-radius:50%; border:1px solid rgba(17,17,17,.15); background:#fff; color:#111; box-shadow:0 2px 6px rgba(0,0,0,.25); font-size:15px; line-height:24px; padding:0; cursor:pointer; display:none; text-align:center;}" +
    ".ws-ovl-rs{position:absolute; right:-9px; bottom:-9px; width:18px; height:18px; border-radius:50%; background:#ef4444; border:2px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,.35); cursor:nwse-resize; display:none;}" +
    ".ws-ovl:hover .ws-ovl-del, .ws-ovl:hover .ws-ovl-rs, .ws-ovl.is-dragging .ws-ovl-rs{display:block;}" +
    ".ovl-sec .ovl-up{display:inline-flex; margin-top:2px; cursor:pointer;}" +
    ".ovl-sec .ovl-up input{display:none;}" +
    ".ovl-row{display:flex; align-items:center; gap:10px; margin-top:8px; padding:6px; border:1px solid var(--line); border-radius:8px; background:#fff;}" +
    ".ovl-row img{width:44px; height:34px; object-fit:contain; background:#f3f4f6; border-radius:4px;}" +
    ".ovl-row span{flex:1; font-size:.78rem; color:var(--muted);}" +
    ".ovl-msg{font-size:.78rem; color:var(--accent); margin-top:6px;}" +
    ".ws-logo-slot{position:absolute; z-index:29; left:81%; top:5%; width:15%; height:13%; box-sizing:border-box; border:2px dashed rgba(255,255,255,.85); border-radius:10px; background:rgba(255,255,255,.12); color:#fff; font:600 15px/1.2 Inter,system-ui,sans-serif; display:flex; align-items:center; justify-content:center; text-align:center; cursor:pointer; padding:4px;}" +
    ".ws-logo-slot:hover{background:rgba(255,255,255,.25); border-color:#fff;}" +
    ".ws-logo-slot input{display:none;}" +
    ".ws-ovl--text{line-height:1.25; min-width:24px;}" +
    ".ws-ovl-tx{white-space:pre-wrap; overflow-wrap:break-word; font-family:var(--font-slide, 'HTL Text', 'Figtree', sans-serif); font-size:22px; line-height:1.25; color:#111; user-select:none;}" +
    ".ws-ovl-tx:empty::before{content:'Text'; opacity:.4;}" +
    ".ws-slide .ws-ovl--text:hover, .ws-slide .ws-ovl--text.is-dragging{outline-color:#ef4444;}" +
    ".ovl-row--tx span{color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0;}" +
    ".ovl-tx-tools{display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin:4px 0 2px 6px;}" +
    ".ovl-tx-tools .btn{min-width:32px; padding:4px 8px;}" +
    ".ovl-tx-tools .btn.is-on{background:var(--ink); color:#fff;}" +
    ".ovl-sw{width:22px; height:22px; border-radius:50%; border:2px solid #fff; box-shadow:0 0 0 1px rgba(0,0,0,.25); cursor:pointer; padding:0;}" +
    ".ovl-sw.is-on{box-shadow:0 0 0 2px var(--accent);}" +
    ".ws-undo{display:flex; gap:4px; margin-right:10px;}" +
    ".ws-undo .ws-zoom-ctrl__btn{display:inline-flex; align-items:center; gap:5px; padding:0 10px; font-size:.74rem; font-weight:500;}" +
    ".ws-undo svg{width:14px; height:14px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round;}";
  document.head.appendChild(st);
  if (window.__HTL_SHARE_TOKEN__) return;

  /* ============================================================ Undo / Redo */
  var undo = [], redo = [], last = null, timer = 0, busy = false, MAX = 40;
  function wsActive() { var s = document.querySelector(".screen.is-active"); return !!s && s.getAttribute("data-screen") === "workspace"; }
  function snap() { try { return window.HTLDeckState ? window.HTLDeckState.snapshot() : null; } catch (e) { return null; } }

  var bar = document.createElement("div");
  bar.className = "ws-zoom-ctrl ws-undo";
  bar.innerHTML =
    '<button type="button" class="ws-zoom-ctrl__btn" id="wsUndo" title="Undo (Ctrl+Z)" disabled><svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>Undo</button>' +
    '<button type="button" class="ws-zoom-ctrl__btn" id="wsRedo" title="Redo (Ctrl+Y)" disabled><svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>Redo</button>';
  var zoomCtrl = document.querySelector(".screen-head__fields .ws-zoom-ctrl");
  if (zoomCtrl) zoomCtrl.parentNode.insertBefore(bar, zoomCtrl);

  function update() {
    var u = $("wsUndo"), r = $("wsRedo");
    if (u) u.disabled = !undo.length && !timer;
    if (r) r.disabled = !redo.length;
  }
  function record() {
    timer = 0;
    if (busy || !wsActive()) { update(); return; }
    var s = snap();
    if (s == null || s === last) { update(); return; }
    if (last != null) undo.push(last);
    if (undo.length > MAX) undo.shift();
    last = s; redo = [];
    update();
  }
  function apply(s) {
    busy = true;
    try { window.HTLDeckState.restore(s); } catch (e) { if (window.console) console.warn("undo failed", e); }
    setTimeout(function () { busy = false; }, 900);
    update();
  }
  function flush() { if (timer) { clearTimeout(timer); record(); } }
  function doUndo() {
    flush();
    if (!undo.length) return;
    redo.push(last); last = undo.pop(); apply(last);
  }
  function doRedo() {
    flush();
    if (!redo.length) return;
    undo.push(last); last = redo.pop(); apply(last);
  }
  window.HTLHistory = {
    changed: function () {
      if (busy) return;
      clearTimeout(timer);
      timer = setTimeout(record, 600);
      update();
    }
  };
  $("wsUndo").addEventListener("click", doUndo);
  $("wsRedo").addEventListener("click", doRedo);

  // keep the history while you stay in this deck; start fresh when a different deck / slide list shows up
  var _act = window.activateScreen;
  window.activateScreen = function (name) {
    var r = _act.apply(this, arguments);
    if (name === "workspace") {
      setTimeout(function () {
        var s = snap();
        if (s == null) return;
        if (last == null || s !== last) { if (last == null || !busy) { undo = []; redo = []; last = s; update(); } }
      }, 900);
    }
    return r;
  };

  document.addEventListener("keydown", function (e) {
    if (!wsActive()) return;
    var k = (e.key || "").toLowerCase();
    if (!(e.ctrlKey || e.metaKey) || (k !== "z" && k !== "y")) return;
    var t = e.target;
    if (t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable)) return; // typing: leave the browser's own undo alone
    e.preventDefault();
    if (k === "y" || (k === "z" && e.shiftKey)) doRedo(); else doUndo();
  });

  /* ============================================================ Logo / image upload */
  function slideStage(i) {
    var el = wsLeft.querySelector('.ws-slide[data-index="' + i + '"]');
    return el && el.querySelector(".thumb-stage");
  }
  function rootBlock(stage) {
    var b = stage && stage.firstElementChild;
    if (!b || b.tagName === "IFRAME" || (b.classList && b.classList.contains("cap-screen"))) return null;
    if (b.classList.contains("cs-slide-canvas")) return b;
    return b;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pct(el, prop) { return parseFloat(el.style[prop]) || 0; }

  function wire(d) {
    if (d.getAttribute("data-wired")) return;
    d.setAttribute("data-wired", "1");
    var block = d.parentNode;
    if (!d.querySelector(".ws-ovl-del")) {
      var del = document.createElement("button");
      del.type = "button"; del.className = "ws-ovl-del"; del.title = d.classList.contains("ws-ovl--text") ? "Remove this text" : "Remove this image"; del.textContent = "×";
      var rs = document.createElement("i");
      rs.className = "ws-ovl-rs"; rs.title = "Drag to resize";
      d.appendChild(del); d.appendChild(rs);
    }
    var delBtn = d.querySelector(".ws-ovl-del"), rsEl = d.querySelector(".ws-ovl-rs");
    var txEl = d.querySelector(".ws-ovl-tx");
    if (txEl && window.MutationObserver) {
      var tmo = 0;
      new MutationObserver(function () {
        clearTimeout(tmo);
        tmo = setTimeout(function () { window.markAutosaveDirty(); if (window.renderWsRight) window.renderWsRight(); }, 150);
      }).observe(txEl, { childList: true, characterData: true, subtree: true });
    }
    delBtn.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    delBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      d.remove();
      window.markAutosaveDirty();
      logoSlots();
      if (window.renderWsRight) window.renderWsRight();
    });
    function rect() { return d.parentNode.getBoundingClientRect(); }
    d.addEventListener("pointerdown", function (e) {
      if (e.target === delBtn || e.target === rsEl || e.button > 0) return;
      e.preventDefault(); e.stopPropagation();
      var R = rect(), x0 = e.clientX, y0 = e.clientY, l0 = pct(d, "left"), t0 = pct(d, "top");
      d.setPointerCapture(e.pointerId);
      d.classList.add("is-dragging");
      function mv(ev) {
        d.style.left = clamp(l0 + (ev.clientX - x0) / R.width * 100, -20, 105) + "%";
        d.style.top = clamp(t0 + (ev.clientY - y0) / R.height * 100, -20, 105) + "%";
      }
      var moved = false;
      function up(ev) {
        d.classList.remove("is-dragging");
        d.removeEventListener("pointermove", mv); d.removeEventListener("pointerup", up); d.removeEventListener("pointercancel", up);
        if (!moved && ev && ev.type === "pointerup" && d.classList.contains("ws-ovl--text")) { editText(d); return; }
        if (moved) window.markAutosaveDirty();
      }
      var _mv = mv;
      mv = function (ev) { if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 3) moved = true; if (moved) _mv(ev); };
      d.addEventListener("pointermove", mv); d.addEventListener("pointerup", up); d.addEventListener("pointercancel", up);
    });
    rsEl.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      var R = rect(), left = d.getBoundingClientRect().left;
      rsEl.setPointerCapture(e.pointerId);
      d.classList.add("is-dragging");
      function mv(ev) { d.style.width = clamp((ev.clientX - left) / R.width * 100, 3, 100) + "%"; }
      function up() {
        d.classList.remove("is-dragging");
        rsEl.removeEventListener("pointermove", mv); rsEl.removeEventListener("pointerup", up); rsEl.removeEventListener("pointercancel", up);
        window.markAutosaveDirty();
      }
      rsEl.addEventListener("pointermove", mv); rsEl.addEventListener("pointerup", up); rsEl.addEventListener("pointercancel", up);
    });
  }
  function wireAll() {
    if (typeof wsLeft === "undefined" || !wsLeft) return;
    Array.prototype.forEach.call(wsLeft.querySelectorAll(".ws-ovl"), wire);
  }
  // slides rebuilt from saved markup lost their controls -> put them back
  var _init = window.initWorkspace;
  window.initWorkspace = function () {
    var r = _init.apply(this, arguments);
    setTimeout(function () { wireAll(); logoSlots(); }, 50); setTimeout(function () { wireAll(); logoSlots(); }, 600);
    return r;
  };

  function addOverlay(file, opts) {
    opts = opts || {};
    var msg = document.querySelector(".ovl-msg");
    if (msg) msg.textContent = "";
    var block = opts.block || rootBlock(slideStage(wsActiveIndex));
    if (!block) { if (msg) msg.textContent = "This slide can't take a picture."; return; }
    if (getComputedStyle(block).position === "static") block.style.position = "relative";
    var url = URL.createObjectURL(file);
    var d = document.createElement("div");
    d.className = "ws-ovl" + (opts.cls ? " " + opts.cls : "");
    d.style.left = (opts.left != null ? opts.left : 5) + "%"; d.style.top = (opts.top != null ? opts.top : 6) + "%"; d.style.width = (opts.width || 16) + "%";
    var img = document.createElement("img");
    img.alt = "";
    img.src = url;
    d.appendChild(img);
    block.appendChild(d);
    wire(d);
    window.markAutosaveDirty();
    if (window.uploadImage) {
      window.uploadImage(file).then(function (stored) { img.src = stored; window.markAutosaveDirty(); if (window.renderWsRight) window.renderWsRight(); })
        .catch(function (err) { d.remove(); alert("The picture could not be saved: " + (err && err.message || "upload failed")); window.markAutosaveDirty(); logoSlots(); });
    }
    logoSlots();
    if (window.renderWsRight) window.renderWsRight();
  }

  /* ------------------------------------------------------------ free text box: add, type, drag anywhere */
  function editText(d) {
    var tx = d.querySelector(".ws-ovl-tx");
    if (!tx) return;
    if (typeof wsOpenTextPopup === "function") { wsOpenTextPopup(tx); return; }
    var v = window.prompt("Text", tx.textContent);
    if (v != null) { tx.textContent = v; window.markAutosaveDirty(); }
  }
  function addText() {
    var msg = document.querySelector(".ovl-msg");
    if (msg) msg.textContent = "";
    var block = rootBlock(slideStage(wsActiveIndex));
    if (!block) { if (msg) msg.textContent = "Text can't be added on this slide."; return; }
    if (getComputedStyle(block).position === "static") block.style.position = "relative";
    var n = block.querySelectorAll(".ws-ovl--text").length;
    var d = document.createElement("div");
    d.className = "ws-ovl ws-ovl--text";
    d.style.left = (40 + n * 3) + "%"; d.style.top = (42 + n * 5) + "%"; d.style.width = "30%";
    var tx = document.createElement("div");
    tx.className = "ws-ovl-tx";
    tx.style.fontSize = "22px"; tx.style.color = "#111111";
    tx.textContent = "Your text";
    d.appendChild(tx);
    block.appendChild(d);
    wire(d);
    window.markAutosaveDirty();
    if (window.renderWsRight) window.renderWsRight();
    setTimeout(function () { editText(d); }, 60);
  }
  var TX_COLORS = [["#111111", "Black"], ["#ffffff", "White"], ["#e5222a", "HTL red"], ["#6b7280", "Grey"]];
  function hex(c) {
    var m = String(c || "").match(/\d+/g);
    if (!m || m.length < 3) return String(c || "").toLowerCase();
    return "#" + m.slice(0, 3).map(function (v) { return ("0" + (+v).toString(16)).slice(-2); }).join("");
  }
  function textRows(block) {
    return Array.prototype.slice.call(block.querySelectorAll(".ws-ovl--text")).map(function (d, n) {
      var tx = d.querySelector(".ws-ovl-tx") || d;
      var size = parseFloat(tx.style.fontSize) || 22, col = hex(tx.style.color || "#111111"), bold = /^(bold|[6-9]00)$/.test(tx.style.fontWeight);
      return '<div class="ovl-row ovl-row--tx" data-t="' + n + '"><span title="' + esc(tx.textContent) + '">' + esc(tx.textContent || "(empty)") + '</span>' +
        '<button type="button" class="btn btn--sm" data-tx="edit">Edit</button><button type="button" class="btn btn--sm" data-tx="rm">Remove</button></div>' +
        '<div class="ovl-tx-tools" data-t="' + n + '">' +
        '<button type="button" class="btn btn--sm" data-tx="smaller" title="Smaller text">A&minus;</button>' +
        '<span class="ws-section__note">' + Math.round(size) + '</span>' +
        '<button type="button" class="btn btn--sm" data-tx="bigger" title="Bigger text">A+</button>' +
        '<button type="button" class="btn btn--sm' + (bold ? " is-on" : "") + '" data-tx="bold" title="Bold"><b>B</b></button>' +
        TX_COLORS.map(function (c) { return '<button type="button" class="ovl-sw' + (col === c[0] ? " is-on" : "") + '" data-tx="color" data-c="' + c[0] + '" title="' + c[1] + '" style="background:' + c[0] + '"></button>'; }).join("") +
        '</div>';
    }).join("");
  }
  function textAction(block, btn) {
    var row = btn.closest("[data-t]");
    var d = block.querySelectorAll(".ws-ovl--text")[+row.getAttribute("data-t")];
    if (!d) return;
    var tx = d.querySelector(".ws-ovl-tx"), k = btn.getAttribute("data-tx");
    var size = parseFloat(tx.style.fontSize) || 22;
    if (k === "edit") { editText(d); return; }
    if (k === "rm") d.remove();
    else if (k === "smaller") tx.style.fontSize = Math.max(8, size - 2) + "px";
    else if (k === "bigger") tx.style.fontSize = Math.min(120, size + 2) + "px";
    else if (k === "bold") tx.style.fontWeight = /^(bold|[6-9]00)$/.test(tx.style.fontWeight) ? "" : "700";
    else if (k === "color") tx.style.color = btn.getAttribute("data-c");
    window.markAutosaveDirty();
    if (window.renderWsRight) window.renderWsRight();
  }

  /* ------------------------------------------------------------ client logo on the Title Page */
  var LOGO_W = 13;
  function isTitle(block) { return !!block && block.classList.contains("block-title-page"); }
  function addClientLogo(file, block) {
    var old = block.querySelector(".ws-ovl--client");
    if (old) old.remove();
    addOverlay(file, { block: block, cls: "ws-ovl--client", left: 100 - 4 - LOGO_W, top: 5, width: LOGO_W });
  }
  function logoSlots() {
    if (typeof wsLeft === "undefined" || !wsLeft) return;
    Array.prototype.forEach.call(wsLeft.querySelectorAll(".ws-slide .block-title-page"), function (block) {
      var slot = block.querySelector(".ws-logo-slot");
      if (block.querySelector(".ws-ovl--client")) { if (slot) slot.remove(); return; }
      if (slot) return;
      if (getComputedStyle(block).position === "static") block.style.position = "relative";
      slot = document.createElement("label");
      slot.className = "ws-logo-slot";
      slot.title = "Add the client's logo here";
      slot.innerHTML = '<input type="file" accept="image/*">+ Client logo';
      slot.addEventListener("click", function (e) { e.stopPropagation(); });
      slot.querySelector("input").addEventListener("change", function () {
        var f = this.files && this.files[0];
        this.value = "";
        if (f) addClientLogo(f, block);
      });
      block.appendChild(slot);
    });
  }
  if (typeof WS_EDIT_ONLY_SELECTOR !== "undefined" && WS_EDIT_ONLY_SELECTOR.indexOf("ws-logo-slot") < 0) WS_EDIT_ONLY_SELECTOR += ", .ws-logo-slot";

  function panel() {
    var right = $("wsRight");
    if (!right || typeof WORKSPACE_SLIDES === "undefined") return;
    var slide = WORKSPACE_SLIDES[wsActiveIndex];
    if (!slide) return;
    var old = right.querySelector(".ovl-sec");
    if (old) old.remove();
    var stage = slideStage(wsActiveIndex), block = rootBlock(stage);
    var sec = document.createElement("div");
    sec.className = "ws-section ovl-sec";
    if (!block || slide.kind === "custom") {
      sec.innerHTML = '<h5>Text, logo or image</h5><p class="ws-empty-note">' +
        (slide.kind === "custom" ? "On a slide you built yourself, use the text and picture buttons on the slide." : "This slide is a fixed picture, so nothing can be added on top of it.") + "</p>";
    } else {
      var items = Array.prototype.slice.call(block.querySelectorAll(".ws-ovl:not(.ws-ovl--text)"));
      var logo = isTitle(block) ? block.querySelector(".ws-ovl--client") : null;
      sec.innerHTML =
        '<h5>Add text <span class="ws-section__note">anywhere on this slide</span></h5>' +
        '<p class="ws-empty-note">Adds a text box to the slide. Click it to change the words, drag it to move it anywhere, drag the red dot to make it wider or narrower.</p>' +
        '<button type="button" class="btn ovl-add-tx">+ Add text</button>' +
        textRows(block) +
        '<div style="height:16px"></div>' +
        (isTitle(block) ?
        '<h5>Client logo <span class="ws-section__note">top-right corner</span></h5>' +
        '<p class="ws-empty-note">Making this deck for a client? Add their logo. It goes in the top-right corner of this slide; drag it to move it, drag the red dot to resize it.</p>' +
        '<label class="btn ovl-up ovl-client"><input type="file" accept="image/*">' + (logo ? "Replace client logo" : "+ Add client logo") + '</label>' +
        (logo ? ' <button type="button" class="btn btn--sm" data-rm-client="1">Remove</button>' : "") +
        '<div style="height:14px"></div>' : "") +
        '<h5>Add a logo or image <span class="ws-section__note">on top of this slide</span></h5>' +
        '<p class="ws-empty-note">Pick a picture from your computer. It appears on the slide: drag it to move it, drag the red dot to make it bigger or smaller.</p>' +
        '<label class="btn ovl-up"><input type="file" accept="image/*">+ Upload a logo or image</label>' +
        '<div class="ovl-msg"></div>' +
        items.map(function (it, n) {
          var im = it.querySelector("img");
          return '<div class="ovl-row" data-n="' + n + '"><img src="' + esc(im ? im.getAttribute("src") : "") + '" alt=""><span>Image ' + (n + 1) + ' on this slide</span><button type="button" class="btn btn--sm" data-rm="' + n + '">Remove</button></div>';
        }).join("");
      sec.querySelector(".ovl-up:not(.ovl-client) input").addEventListener("change", function () {
        var f = this.files && this.files[0];
        this.value = "";
        if (f) addOverlay(f);
      });
      var ci = sec.querySelector(".ovl-client input");
      if (ci) ci.addEventListener("change", function () {
        var f = this.files && this.files[0];
        this.value = "";
        if (f) addClientLogo(f, block);
      });
      sec.addEventListener("click", function (e) {
        if (e.target.closest(".ovl-add-tx")) { addText(); return; }
        var tb = e.target.closest("[data-tx]");
        if (tb) { textAction(block, tb); return; }
        if (e.target.closest("[data-rm-client]")) {
          var l = block.querySelector(".ws-ovl--client");
          if (l) { l.remove(); window.markAutosaveDirty(); logoSlots(); window.renderWsRight(); }
          return;
        }
        var b = e.target.closest("[data-rm]");
        if (!b) return;
        var it = items[+b.getAttribute("data-rm")];
        if (it) { it.remove(); window.markAutosaveDirty(); window.renderWsRight(); }
      });
    }
    // right under the slide's own options, above "Your files"
    var files = right.querySelector(".src-panel, .src-sec");
    if (files) right.insertBefore(sec, files); else right.appendChild(sec);
  }
  var _rwr = window.renderWsRight;
  if (_rwr) window.renderWsRight = function () { var r = _rwr.apply(this, arguments); try { panel(); } catch (e) { if (window.console) console.warn(e); } return r; };
})();
