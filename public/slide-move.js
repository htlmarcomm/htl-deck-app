/* Move slides to another position in the deck.
 *
 *  - Drag the ⠿ handle on a slide (as before) — the new order is now kept in
 *    the deck itself, so it is saved and survives a reload.
 *  - Or, in the right-hand panel: "Move up", "Move down", or type a page
 *    number and press "Move" (e.g. move page 1 to page 6).
 *  - Or from the slide's "…" menu: "Move to page…".
 *
 * Page numbers on the slides (and the small number badge) are counted from
 * the order, so they update by themselves after every move.
 */
(function () {
  if (window.__HTL_SHARE_TOKEN__) return;
  function $(id) { return document.getElementById(id); }
  function count() { return typeof WORKSPACE_SLIDES !== "undefined" ? WORKSPACE_SLIDES.length : 0; }

  var css = document.createElement("style");
  css.textContent =
    ".mv-sec .mv-row{display:flex; align-items:center; gap:8px; flex-wrap:wrap;}" +
    ".mv-sec .mv-row + .mv-row{margin-top:10px;}" +
    ".mv-sec .mv-pos{font-size:.86rem; color:var(--ink); margin-bottom:10px;}" +
    ".mv-sec .mv-pos b{font-variant-numeric:tabular-nums;}" +
    ".mv-sec input{width:64px; padding:7px 8px; border:1px solid var(--line-strong); border-radius:8px; font:inherit; font-size:.86rem; text-align:center; background:var(--surface); color:var(--ink);}" +
    ".mv-sec .mv-msg{font-size:.78rem; color:var(--accent); margin-top:6px; min-height:1em;}" +
    ".ws-slide.mv-flash{box-shadow:0 0 0 4px rgba(229,34,42,.55) !important; transition:box-shadow .2s;}";
  document.head.appendChild(css);

  /* ------------------------------------------------------------ the move itself */
  // from / to are 0-based positions in the deck
  function moveSlide(from, to) {
    var n = count();
    if (from < 0 || from >= n) return;
    to = Math.max(0, Math.min(n - 1, to));
    if (to === from) return;
    var item = WORKSPACE_SLIDES.splice(from, 1)[0];
    WORKSPACE_SLIDES.splice(to, 0, item);
    if (typeof wsSelectedIndices !== "undefined") wsSelectedIndices = {};
    wsBuilt = false;          // rebuild in the new order (edits are kept: deck-store captures them first)
    initWorkspace();
    selectWsSlide(to);
    setTimeout(function () {
      var el = wsLeft.querySelector('.ws-slide[data-index="' + to + '"]');
      if (!el) return;
      el.scrollIntoView({ block: "center" });
      el.classList.add("mv-flash");
      setTimeout(function () { el.classList.remove("mv-flash"); }, 900);
    }, 80);
    markAutosaveDirty();
  }
  window.HTLMoveSlide = moveSlide;

  /* ------------------------------------------------------------ drag and drop: keep the order in the deck */
  // The original drop handler only moved the slide on screen; the deck's own
  // list (what gets saved) kept the old order. Handle the drop here instead.
  function dragSrc() { return wsLeft.querySelector(".ws-slide.is-dragging"); }
  document.addEventListener("drop", function (e) {
    if (typeof wsLeft === "undefined" || !wsLeft || !wsLeft.contains(e.target)) return;
    var src = dragSrc(), el = e.target.closest(".ws-slide");
    if (!src || !el || el === src) return;
    e.preventDefault(); e.stopPropagation();
    var r = el.getBoundingClientRect();
    var before = (e.clientY - r.top) < r.height / 2;
    var from = +src.getAttribute("data-index"), at = +el.getAttribute("data-index");
    var to = before ? at : at + 1;
    if (from < to) to -= 1;
    src.classList.remove("is-dragging");
    wsLeft.querySelectorAll(".ws-slide").forEach(function (s) { s.classList.remove("drop-before", "drop-after"); });
    moveSlide(from, to);
  }, true);
  // while dragging, scroll the slide list when the pointer nears its top or bottom edge
  document.addEventListener("dragover", function (e) {
    if (typeof wsLeft === "undefined" || !wsLeft || !dragSrc()) return;
    var r = wsLeft.getBoundingClientRect(), edge = 90;
    if (e.clientY < r.top + edge) wsLeft.scrollTop -= Math.ceil((r.top + edge - e.clientY) / 3);
    else if (e.clientY > r.bottom - edge) wsLeft.scrollTop += Math.ceil((e.clientY - (r.bottom - edge)) / 3);
  });

  /* ------------------------------------------------------------ right-hand panel */
  function panel() {
    var right = $("wsRight"), n = count();
    if (!right || !n || typeof wsActiveIndex === "undefined") return;
    var old = right.querySelector(".mv-sec");
    if (old) old.remove();
    var i = wsActiveIndex, sec = document.createElement("div");
    sec.className = "ws-section mv-sec";
    sec.innerHTML =
      '<h5>Slide position</h5>' +
      '<div class="mv-pos">This is page <b>' + (i + 1) + '</b> of ' + n + '.</div>' +
      '<div class="mv-row">' +
        '<button type="button" class="btn btn--sm" data-mv="up"' + (i === 0 ? " disabled" : "") + '>&uarr; Move up</button>' +
        '<button type="button" class="btn btn--sm" data-mv="down"' + (i === n - 1 ? " disabled" : "") + '>&darr; Move down</button>' +
      '</div>' +
      '<div class="mv-row"><label for="mvTo" style="font-size:.86rem">Move to page</label>' +
        '<input id="mvTo" type="number" min="1" max="' + n + '" inputmode="numeric" placeholder="' + (i + 1) + '">' +
        '<button type="button" class="btn btn--sm" data-mv="to">Move</button></div>' +
      '<div class="mv-msg"></div>';
    sec.addEventListener("click", function (e) {
      var b = e.target.closest("[data-mv]");
      if (!b) return;
      var k = b.getAttribute("data-mv");
      if (k === "up") moveSlide(i, i - 1);
      else if (k === "down") moveSlide(i, i + 1);
      else go();
    });
    var inp = sec.querySelector("#mvTo");
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    function go() {
      var v = parseInt(inp.value, 10), msg = sec.querySelector(".mv-msg");
      if (!(v >= 1 && v <= n)) { msg.textContent = "Type a page number from 1 to " + n + "."; return; }
      if (v === i + 1) { msg.textContent = "It is already on page " + v + "."; return; }
      moveSlide(i, v - 1);
    }
    // right under the slide's title and Replace / Delete buttons
    var title = right.querySelector(".ws-slide-actions") || right.querySelector("h3, h4");
    var anchor = title && title.closest("#wsRight > *");
    if (anchor && anchor.nextSibling) right.insertBefore(sec, anchor.nextSibling);
    else if (anchor) right.appendChild(sec);
    else right.insertBefore(sec, right.firstChild);
  }
  var _rwr = window.renderWsRight;
  if (_rwr) window.renderWsRight = renderWsRight = function () {
    var r = _rwr.apply(this, arguments);
    try { panel(); } catch (e) { if (window.console) console.warn(e); }
    return r;
  };

  /* ------------------------------------------------------------ "…" menu on the slide */
  new MutationObserver(function () {
    var menu = document.querySelector(".ws-slide__menu.is-open");
    if (!menu || menu.querySelector('[data-action="move"]')) return;
    // the "…" button floats over the slide the pointer is on
    var from = (typeof wsHoverSlideIdx !== "undefined" && wsHoverSlideIdx >= 0) ? wsHoverSlideIdx : wsActiveIndex;
    var b = document.createElement("button");
    b.type = "button"; b.setAttribute("data-action", "move");
    b.textContent = "Move to page…";
    b.addEventListener("click", function () {
      menu.remove();
      var n = count(), v = window.prompt("Move this slide (now page " + (from + 1) + ") to which page? 1 to " + n, "");
      v = parseInt(v, 10);
      if (v >= 1 && v <= n) moveSlide(from, v - 1);
    });
    menu.insertBefore(b, menu.firstChild);
    // locked company slides can still be moved
    setTimeout(function () { b.disabled = false; b.classList.remove("is-locked"); }, 0);
  }).observe(document.body, { childList: true });
})();
