/* Download a deck as PDF: one slide per page, exactly as the share link shows it.
   Uses the browser's own "Save as PDF" (print), so text stays sharp and selectable and
   photos keep full quality. Buttons: the Share step (finalize window) and the share screen. */
(function () {
  "use strict";
  if (!window.__HTL_USER__ || window.__HTL_SHARE_TOKEN__) return;

  var W = 1180, H = 664;   // the deck's slide frame (see fillSnippets / watchSlideStage)
  var css = document.createElement("style");
  css.textContent =
    "#pdfPrint{position:fixed; left:-30000px; top:0; width:" + W + "px; counter-reset:ss-page; background:#fff;}" +
    "#pdfPrint [data-reveal], #pdfPrint [data-stagger-item]{opacity:1 !important; transform:none !important; transition:none !important;}" +
      "#pdfPrint .share-slide{zoom:1 !important; width:" + W + "px !important; height:" + H + "px !important; margin:0 !important; padding:0 !important; box-shadow:none !important; border:0 !important; border-radius:0 !important; overflow:hidden; background:#fff;}" +
    ".pdf-btn{white-space:nowrap; display:inline-flex; align-items:center;}" +
    "#finalizeModal .modal-footer{flex-wrap:wrap; row-gap:10px;}" +
    "#finalizeModal .modal-footer .btn{white-space:nowrap;}" +
    "#finalizeModal .modal-footer .pdf-btn{margin-right:auto;}" +
    ".pdf-btn svg{width:15px; height:15px; margin-right:6px; vertical-align:-2px;}" +
    ".pdf-busy{position:fixed; inset:0; z-index:9999; background:rgba(20,19,15,.45); display:flex; align-items:center; justify-content:center;}" +
    ".pdf-busy div{background:var(--paper,#fff); border-radius:14px; padding:18px 24px; font-size:.95rem; box-shadow:0 20px 50px rgba(0,0,0,.3);}" +
    "@media print{" +
      "@page{size:" + W + "px " + H + "px; margin:0;}" +
      "html,body{margin:0 !important; padding:0 !important; background:#fff !important; width:" + W + "px;}" +
      "body.is-printing-pdf > *:not(#pdfPrint){display:none !important;}" +
      "body.is-printing-pdf #pdfPrint{position:static !important; left:auto !important;}" +
      "#pdfPrint .share-slide{break-after:page; page-break-after:always;}" +
      "#pdfPrint .share-slide:last-child{break-after:auto; page-break-after:auto;}" +
      "#pdfPrint, #pdfPrint *{-webkit-print-color-adjust:exact !important; print-color-adjust:exact !important;}" +
    "}";
  document.head.appendChild(css);

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>';

  function imagesIn(root) {
    var urls = [];
    root.querySelectorAll("img").forEach(function (i) { if (i.src) urls.push(i.src); });
    root.querySelectorAll("[style*='background-image']").forEach(function (e) {
      var m = (e.getAttribute("style") || "").match(/url\((?:&quot;|["'])?([^"')&]+)/);
      if (m) urls.push(m[1]);
    });
    return Promise.all(urls.map(function (u) {
      return new Promise(function (res) { var im = new Image(); im.onload = im.onerror = res; im.src = u; });
    }));
  }

  function frames(n) { return new Promise(function (res) { (function step(k) { if (!k) return res(); requestAnimationFrame(function () { step(k - 1); }); })(n); }); }

  // slides: [{key, html}] as the share link stores them
  function exportPdf(slides, name) {
    if (!slides || !slides.length) { alert("There are no slides to download yet."); return; }
    var busy = document.createElement("div");
    busy.className = "pdf-busy";
    busy.innerHTML = "<div>Preparing the PDF… (" + slides.length + " slides)</div>";
    document.body.appendChild(busy);
    var old = document.getElementById("pdfPrint");
    if (old) old.remove();
    var box = document.createElement("div");
    box.id = "pdfPrint";
    slides.forEach(function (s) {
      var wrap = document.createElement("div"); wrap.className = "share-slide";
      var stage = document.createElement("div"); stage.className = "thumb-stage real-scope";
      stage.setAttribute("data-key", s.key); stage.style.width = W + "px";
      stage.innerHTML = s.html || ""; stage.dataset.filled = "1";
      wrap.appendChild(stage); box.appendChild(wrap);
    });
    document.body.appendChild(box);
    if (typeof fillSnippets === "function") fillSnippets(box);
      box.querySelectorAll('[data-reveal],[data-stagger-item]').forEach(function (el) { el.classList.add('is-revealed'); });       // sizes each slide to the frame
    var title = document.title;
    Promise.all([imagesIn(box), document.fonts ? document.fonts.ready : null])
      .then(function () { return frames(3); })
      .then(function () { return new Promise(function (r) { setTimeout(r, 400); }); })
      .then(function () {
        busy.remove();
        document.title = (name || "HTL deck").replace(/[\\/:*?"<>|]+/g, " ").trim();   // the PDF's file name
        document.body.classList.add("is-printing-pdf");
        var done = function () {
          document.body.classList.remove("is-printing-pdf");
          document.title = title;
          box.remove();
          window.removeEventListener("afterprint", done);
        };
        window.addEventListener("afterprint", done);
        window.print();
        setTimeout(function () { if (document.body.classList.contains("is-printing-pdf") && !window.matchMedia("print").matches) done(); }, 1500);
      })
      .catch(function (e) { busy.remove(); box.remove(); alert("Could not make the PDF: " + (e && e.message || e)); });
  }

  function deckName() {
    var n = document.getElementById("wsDeckName") || document.querySelector("[data-deck-name]");
    return (window.HTLDeck && window.HTLDeck.name && window.HTLDeck.name()) || (n && (n.value || n.textContent)) || "HTL deck";
  }

  // Share step (finalize window).
  //  - Deck already shared: the two link options stay as they are and a third
  //    option, "Export as PDF", is added under them.
  //  - First share: a "Download PDF" button sits next to "Create link".
  function pdfNow() { exportPdf(window.HTLDeck ? window.HTLDeck.slides() : [], deckName()); }
  new MutationObserver(function () {
    var modal = document.getElementById("finalizeModal");
    if (!modal || !modal.firstChild || modal.querySelector("[data-mode='pdf'], .pdf-btn")) return;
    var cards = modal.querySelectorAll(".option-card");
    var go = modal.querySelector("#finalizeGo");
    if (cards.length) {
      var card = document.createElement("div");
      card.className = "option-card"; card.setAttribute("data-mode", "pdf");
      card.innerHTML = '<div class="option-card__head"><span class="radio"></span>Export as PDF</div>' +
        '<p>Download this deck as a PDF, one slide per page. The links stay as they are.</p>';
      cards[cards.length - 1].insertAdjacentElement("afterend", card);
      modal.__pdfLabel = go ? go.textContent : "Share";
      if (!modal.__pdfHooked) modal.__pdfHooked = true, modal.addEventListener("click", function (e) {
        var c = e.target.closest && e.target.closest(".option-card");
        if (c) {
          modal.querySelectorAll(".option-card").forEach(function (x) { x.classList.toggle("selected", x === c); });
          var g = modal.querySelector("#finalizeGo");
          if (g) g.textContent = c.getAttribute("data-mode") === "pdf" ? "Download PDF" : modal.__pdfLabel;
          return;
        }
        if (e.target.closest && e.target.closest("#finalizeGo") && modal.querySelector(".option-card.selected[data-mode='pdf']")) {
          e.preventDefault(); e.stopImmediatePropagation();
          pdfNow();
        }
      }, true);
    } else {
      var foot = modal.querySelector(".modal-footer");
      if (!foot) return;
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "btn pdf-btn"; btn.innerHTML = ICON + "Download PDF";
      btn.title = "Save the deck as a PDF, one slide per page";
      btn.addEventListener("click", pdfNow);
      foot.insertBefore(btn, foot.firstChild);
    }
  }).observe(document.body, { childList: true, subtree: true });

  // share screen: "Download PDF" next to Copy link / Open in new tab
  function shareButton() {
    var actions = document.querySelector('[data-screen="share"] .share-footer__actions');
    if (!actions || actions.querySelector(".pdf-btn")) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn btn--sm pdf-btn"; b.innerHTML = ICON + "Download PDF";
    b.addEventListener("click", function () {
      exportPdf((window.HTLDeck && window.HTLDeck.sharedSlides()) || [], deckName());
    });
    actions.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", shareButton); else shareButton();

  window.HTLExportPdf = exportPdf;
})();
