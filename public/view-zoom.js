/* Zooming while looking at slides.
 *
 * A slide is a fixed 1180 x 664 picture. Zooming should make that picture
 * bigger or smaller as a whole, the way an image viewer does, and never
 * change how the slide is laid out.
 *
 *  - Editor: Ctrl/Cmd + plus, minus, 0 and a trackpad pinch (or Ctrl + mouse
 *    wheel) anywhere on the editor drive the editor's own zoom ("Smaller" /
 *    "Bigger"). The browser's page zoom is not used there, so the side panel
 *    and buttons stay where they are and only the slides get bigger.
 *    Ctrl/Cmd + 0 fits the slide to the window again.
 *  - If the browser's page zoom is changed anyway (from the browser menu),
 *    or the window is resized, the editor re-fits the slide when it was on
 *    "Fit to window", so the whole slide stays in view.
 *  - Preview: the same keys and pinch make the preview slides bigger or
 *    smaller, with - / + / Fit buttons in its header. It opens
 *    with the slides as wide as the window allows.
 */
(function () {
  function $(id) { return document.getElementById(id); }
  function onEditor() {
    var s = document.querySelector('.screen[data-screen="workspace"]');
    return !!(s && s.classList.contains("is-active")) || document.body.getAttribute("data-screen") === "workspace";
  }
  function previewOpen() { var m = $("wsPreviewModal"); return !!(m && m.classList.contains("is-open")); }

  /* ------------------------------------------------------------ editor */
  var fitMode = true; // the editor opens on "Fit to window"
  function edZoom() { return typeof wsZoomLevel === "number" ? wsZoomLevel : 0.5; }
  function edSet(v) { if (typeof setWsZoom === "function") setWsZoom(v); }
  function edFit() {
    if (typeof wsFitZoom === "function" && $("wsLeft") && $("wsLeft").clientWidth) { edSet(wsFitZoom()); fitMode = true; }
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("#wsZoomFit")) fitMode = true;
    else if (e.target.closest("#wsZoomIn, #wsZoomOut, #wsZoom100")) fitMode = false;
  }, true);

  /* ------------------------------------------------------------ preview */
  var PV_W = 1180, pvZoom = 0, pvFit = true;
  var css = document.createElement("style");
  css.textContent =
    ".ws-preview-modal__head{max-width:min(1240px, calc(100vw - 40px)) !important;}" +
    ".ws-preview-scroll{max-width:min(1240px, calc(100vw - 40px)) !important; align-items:safe center !important; overflow:auto !important;}" +
    ".ws-preview-scroll .share-slide{zoom:var(--pv-zoom, 0.4) !important; flex-shrink:0;}" +
    ".pv-zoom{display:flex; align-items:center; gap:6px; margin-left:auto; margin-right:12px;}" +
    ".pv-zoom button{appearance:none; border:1px solid rgba(255,255,255,.35); background:transparent; color:#fff; border-radius:8px; padding:5px 10px; font:inherit; font-size:0.8rem; cursor:pointer;}" +
    ".pv-zoom button:hover{background:rgba(255,255,255,.12);}" +
    ".pv-zoom button.pv-sign{min-width:32px; padding:3px 0; font-size:1.05rem; line-height:1;}" +
    ".pv-zoom span{min-width:44px; text-align:center; font-size:0.8rem; color:#fff; opacity:.85;}";
  document.head.appendChild(css);

  function pvFitZoom() {
    var sc = $("wsPreviewScroll");
    var w = (sc && sc.clientWidth) ? sc.clientWidth - 30 : 480;
    return Math.max(0.15, Math.min(2, Math.floor(w / PV_W * 100) / 100));
  }
  function pvSet(v, fit) {
    var sc = $("wsPreviewScroll");
    if (!sc) return;
    var prev = pvZoom || v;
    pvZoom = Math.max(0.15, Math.min(2, Math.round(v * 100) / 100));
    pvFit = !!fit;
    var ratio = pvZoom / prev;
    var midY = sc.scrollTop + sc.clientHeight / 2, midX = sc.scrollLeft + sc.clientWidth / 2;
    sc.style.setProperty("--pv-zoom", pvZoom);
    sc.scrollTop = midY * ratio - sc.clientHeight / 2;
    sc.scrollLeft = midX * ratio - sc.clientWidth / 2;
    var lab = $("pvZoomLabel");
    if (lab) lab.textContent = Math.round(pvZoom * 100) + "%";
  }
  function pvControls() {
    var head = document.querySelector(".ws-preview-modal__head");
    if (!head || $("pvZoomLabel")) return;
    var box = document.createElement("div");
    box.className = "pv-zoom";
    box.innerHTML = '<button type="button" data-pv="out" class="pv-sign" title="Make the slides smaller" aria-label="Make the slides smaller">&minus;</button><span id="pvZoomLabel">40%</span>' +
      '<button type="button" data-pv="in" class="pv-sign" title="Make the slides bigger" aria-label="Make the slides bigger">+</button><button type="button" data-pv="fit">Fit to window</button>';
    var close = $("wsPreviewClose");
    head.insertBefore(box, close || null);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pv]");
      if (!b) return;
      var k = b.getAttribute("data-pv");
      if (k === "fit") pvSet(pvFitZoom(), true);
      else pvSet((pvZoom || 0.4) + (k === "in" ? 0.1 : -0.1), false);
    });
  }
  // open the preview fitted to the window
  var fab = $("wsPreviewFab");
  if (fab) fab.addEventListener("click", function () {
    pvControls();
    pvZoom = 0;
    requestAnimationFrame(function () { pvSet(pvFitZoom(), true); });
  });

  /* ------------------------------------------------------------ keys and pinch */
  function zoomBy(step) {
    if (previewOpen()) { pvSet((pvZoom || 0.4) + step, false); return true; }
    if (onEditor()) { fitMode = false; edSet(edZoom() + step); return true; }
    return false;
  }
  function zoomFit() {
    if (previewOpen()) { pvSet(pvFitZoom(), true); return true; }
    if (onEditor()) { edFit(); return true; }
    return false;
  }
  document.addEventListener("keydown", function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    var k = e.key, done = false;
    if (k === "+" || k === "=" || e.code === "NumpadAdd") done = zoomBy(0.1);
    else if (k === "-" || k === "_" || e.code === "NumpadSubtract") done = zoomBy(-0.1);
    else if (k === "0" || e.code === "Numpad0") done = zoomFit();
    if (done) e.preventDefault();
  }, true);

  // pinch / Ctrl + wheel anywhere on the editor or the preview (the canvas
  // itself already handles it; this covers the panel and the page around it)
  window.addEventListener("wheel", function (e) {
    if (!e.ctrlKey) return;
    if (previewOpen()) {
      e.preventDefault();
      pvSet((pvZoom || 0.4) - e.deltaY * 0.0015, false);
      return;
    }
    if (!onEditor()) return;
    var left = $("wsLeft");
    if (left && left.contains(e.target)) { fitMode = false; return; } // the canvas handles its own
    e.preventDefault();
    fitMode = false;
    edSet(edZoom() - e.deltaY * 0.0015);
  }, { passive: false, capture: true });

  // window resized, or the browser's own page zoom changed: keep "fit" fitted
  var t = null;
  window.addEventListener("resize", function () {
    clearTimeout(t);
    t = setTimeout(function () {
      if (onEditor() && fitMode) edFit();
      if (previewOpen() && pvFit) pvSet(pvFitZoom(), true);
    }, 120);
  });
  /* ------------------------------------------------------------ browser "minimum font size"
   * Some browsers are set to never show text below a minimum size (Chrome:
   * Settings > Appearance > Customize fonts > Minimum font size). Slides are
   * drawn to scale, so that setting blows the small text up and it overlaps.
   * The app can't switch it off, so it tells the person once how to. */
  function minFontSize() {
    var t = document.createElement("span");
    t.style.cssText = "position:absolute;left:-9999px;top:0;font-size:3px;line-height:1;";
    t.textContent = "x";
    document.body.appendChild(t);
    var v = parseFloat(getComputedStyle(t).fontSize) || 3;
    t.remove();
    return v > 3.5 ? Math.round(v) : 0;
  }
  function fontNotice() {
    var min = minFontSize();
    var old = $("minFontNotice");
    if (!min) { if (old) old.remove(); return; }
    try { if (sessionStorage.getItem("htlMinFontHidden")) return; } catch (e) {}
    if (old) return;
    var n = document.createElement("div");
    n.id = "minFontNotice";
    n.setAttribute("role", "status");
    n.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;max-width:min(760px,calc(100vw - 32px));" +
      "background:#111;color:#fff;border-radius:12px;padding:12px 44px 12px 16px;font:14px/1.45 Inter,system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.3);";
    var ua = navigator.userAgent, chrome = /Chrome|CriOS|Edg\//.test(ua), safari = !chrome && /Safari\//.test(ua);
    n.innerHTML = "<b>Slide text may overlap in this browser.</b> It is set to never show text smaller than " + min + "px, so small slide text is enlarged. " +
      (chrome ? "To fix: open <b>Settings &rarr; Appearance &rarr; Customize fonts</b> (in Edge: <b>Settings &rarr; Appearance &rarr; Fonts</b>) and move <b>Minimum font size</b> all the way to the left (Tiny), then reload this page."
              : safari ? "To fix: open <b>Safari &rarr; Settings &rarr; Advanced</b> and untick <b>Never use font sizes smaller than</b>, then reload this page."
              : "To fix: set the browser's minimum font size to none, then reload this page.") +
      '<button type="button" aria-label="Close" style="position:absolute;right:8px;top:8px;width:28px;height:28px;border:0;border-radius:50%;background:rgba(255,255,255,.15);color:#fff;font-size:16px;cursor:pointer;">&times;</button>';
    n.querySelector("button").addEventListener("click", function () {
      n.remove();
      try { sessionStorage.setItem("htlMinFontHidden", "1"); } catch (e) {}
    });
    document.body.appendChild(n);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fontNotice); else fontNotice();
  window.addEventListener("focus", fontNotice);
})();
