/* "Change photo" picker: choose where the picture comes from, then crop / position it.
   Sources: this computer (button or drag-drop), a picture copied from Google or any site (Ctrl+V),
   an image link (pasted address; fetched through /api/image-proxy so it can be cropped), or a
   Google Images search that opens in a new tab. The crop box has the exact shape of the photo
   on the slide, so what you see is what the slide shows. The current photo opens first, so it
   can just be re-cropped. Result goes through the app's normal photo path (stored, autosaved). */
(function () {
  "use strict";
  if (!window.__HTL_USER__ || window.__HTL_SHARE_TOKEN__) return;

  function $(id) { return document.getElementById(id); }

  var css = document.createElement("style");
  css.textContent =
    ".pp-modal{position:fixed; inset:0; z-index:520; display:none; background:rgba(20,19,15,.6); padding:24px 16px; overflow-y:auto;}" +
    ".pp-modal.is-open{display:block;}" +
    ".pp-card{max-width:980px; margin:0 auto; background:var(--paper); border-radius:var(--radius-lg,16px); box-shadow:0 30px 70px rgba(0,0,0,.4); padding:20px 22px;}" +
    ".pp-head{display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;} .pp-head h3{font-size:1.1rem; margin:0;}" +
    ".pp-body{display:grid; grid-template-columns:300px 1fr; gap:20px;} @media(max-width:820px){.pp-body{grid-template-columns:1fr;}}" +
    ".pp-src{display:flex; flex-direction:column; gap:14px;}" +
    ".pp-box{border:1px solid var(--line); border-radius:12px; padding:12px; background:var(--surface);}" +
    ".pp-box h4{margin:0 0 4px; font-size:.82rem;} .pp-box p{margin:0 0 8px; font-size:.74rem; color:var(--muted); line-height:1.45;}" +
    ".pp-row{display:flex; gap:6px;} .pp-row input{flex:1; min-width:0; border:1px solid var(--line-strong); border-radius:8px; padding:8px 10px; font-size:.82rem; background:var(--paper); color:var(--ink); font-family:var(--font-ui);}" +
    ".pp-drop{border:2px dashed var(--line-strong); border-radius:10px; padding:14px 10px; text-align:center; font-size:.78rem; color:var(--muted);}" +
    ".pp-drop.is-over{border-color:var(--accent); background:var(--accent-wash); color:var(--ink);}" +
    ".pp-drop label{position:relative; overflow:hidden; display:inline-flex; margin-top:8px;} .pp-drop input[type=file]{position:absolute; inset:0; opacity:0; cursor:pointer;}" +
    ".pp-paste{border:2px dashed var(--line-strong); border-radius:10px; padding:12px; text-align:center; font-size:.78rem; color:var(--muted); outline:none;}" +
    ".pp-paste:focus{border-color:var(--accent); color:var(--ink);}" +
    ".pp-crop{display:flex; flex-direction:column; gap:10px; min-width:0;}" +
    ".pp-stage{position:relative; background:#2a2926; border-radius:12px; height:420px; overflow:hidden; display:flex; align-items:center; justify-content:center; user-select:none; touch-action:none;}" +
    ".pp-frame{position:relative; overflow:hidden; box-shadow:0 0 0 9999px rgba(0,0,0,.55); outline:2px solid #fff; cursor:grab;}" +
    ".pp-frame.is-drag{cursor:grabbing;} .pp-frame img{position:absolute; left:0; top:0; max-width:none; pointer-events:none; transform-origin:0 0;}" +
    ".pp-frame .pp-grid{position:absolute; inset:0; pointer-events:none; background:" +
      "linear-gradient(to right,transparent 33.2%,rgba(255,255,255,.35) 33.3%,transparent 33.5%,transparent 66.5%,rgba(255,255,255,.35) 66.6%,transparent 66.8%)," +
      "linear-gradient(to bottom,transparent 33.2%,rgba(255,255,255,.35) 33.3%,transparent 33.5%,transparent 66.5%,rgba(255,255,255,.35) 66.6%,transparent 66.8%);}" +
    ".pp-empty{color:#bdb7ad; font-size:.86rem; text-align:center; padding:20px; line-height:1.6;}" +
    ".pp-tools{display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:.78rem; color:var(--muted);}" +
    ".pp-tools input[type=range]{flex:1; min-width:140px; accent-color:var(--accent);}" +
    ".pp-foot{display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:14px; flex-wrap:wrap;}" +
    ".pp-msg{font-size:.8rem; color:var(--muted); min-height:1em;} .pp-msg.is-err{color:var(--accent);}";
  document.head.appendChild(css);

  var modal = document.createElement("div");
  modal.className = "pp-modal";
  modal.innerHTML =
    '<div class="pp-card" role="dialog" aria-modal="true" aria-labelledby="ppTitle">' +
      '<div class="pp-head"><h3 id="ppTitle">Change photo</h3><button type="button" class="btn btn--ghost" id="ppClose">Cancel</button></div>' +
      '<div class="pp-body">' +
        '<div class="pp-src">' +
          '<div class="pp-box"><h4>From this computer</h4>' +
            '<div class="pp-drop" id="ppDrop">Drag a picture here<br><label class="btn btn--sm">Choose a file<input type="file" id="ppFile" accept="image/*"></label></div></div>' +
          '<div class="pp-box"><h4>Find it on Google</h4>' +
            '<p>Search opens Google Images in a new tab. Right-click the picture you like and choose <b>Copy image</b> (then paste below) or <b>Copy image address</b> (then paste it as a link).</p>' +
            '<div class="pp-row"><input type="text" id="ppQuery" placeholder="e.g. Hyatt Regency Pune building"><button type="button" class="btn btn--sm" id="ppGoogle">Search</button></div></div>' +
          '<div class="pp-box"><h4>Paste a picture</h4>' +
            '<div class="pp-paste" id="ppPaste" tabindex="0">Click here, then press <b>Ctrl + V</b><br>(a picture you copied from Google or any website)</div></div>' +
          '<div class="pp-box"><h4>Image link</h4>' +
            '<div class="pp-row"><input type="url" id="ppUrl" placeholder="https://…/photo.jpg"><button type="button" class="btn btn--sm" id="ppLoad">Use</button></div></div>' +
        '</div>' +
        '<div class="pp-crop">' +
          '<div class="pp-stage" id="ppStage"><div class="pp-empty" id="ppEmpty">Pick a picture on the left.<br>Then drag it to position it and use the slider to zoom.</div></div>' +
          '<div class="pp-tools"><span>Zoom</span><input type="range" id="ppZoom" min="1" max="4" step="0.01" value="1"><button type="button" class="btn btn--sm" id="ppFit">Reset</button></div>' +
          '<div class="pp-tools">Drag the picture to choose what shows. The white box is the exact shape of the photo on the slide.</div>' +
        '</div>' +
      '</div>' +
      '<div class="pp-foot"><span class="pp-msg" id="ppMsg"></span><button type="button" class="btn btn--accent" id="ppApply" disabled>Use this photo</button></div>' +
    '</div>';
  document.body.appendChild(modal);

  var S = { target: null, apply: null, img: null, ratio: 1.5, fw: 0, fh: 0, base: 1, zoom: 1, x: 0, y: 0, loadId: 0 };

  function msg(t, err) { var m = $("ppMsg"); m.textContent = t || ""; m.classList.toggle("is-err", !!err); }

  function frameSize() {
    var st = $("ppStage"), W = st.clientWidth - 40, H = st.clientHeight - 40;
    var w = W, h = w / S.ratio;
    if (h > H) { h = H; w = h * S.ratio; }
    S.fw = Math.round(w); S.fh = Math.round(h);
  }

  function clamp() {
    var iw = S.img.naturalWidth * S.base * S.zoom, ih = S.img.naturalHeight * S.base * S.zoom;
    S.x = Math.min(0, Math.max(S.fw - iw, S.x));
    S.y = Math.min(0, Math.max(S.fh - ih, S.y));
  }
  function draw() {
    if (!S.img) return;
    clamp();
    var el = $("ppImg");
    el.style.width = S.img.naturalWidth * S.base * S.zoom + "px";
    el.style.height = S.img.naturalHeight * S.base * S.zoom + "px";
    el.style.left = S.x + "px"; el.style.top = S.y + "px";
  }
  function setZoom(z, cx, cy) {                     // keep the point under (cx,cy) still
    if (cx == null) { cx = S.fw / 2; cy = S.fh / 2; }
    var k = z / S.zoom;
    S.x = cx - (cx - S.x) * k; S.y = cy - (cy - S.y) * k;
    S.zoom = z; $("ppZoom").value = z; draw();
  }

  function show(img) {
    S.img = img; frameSize();
    S.base = Math.max(S.fw / img.naturalWidth, S.fh / img.naturalHeight);   // cover the frame
    S.zoom = 1; $("ppZoom").value = 1;
    S.x = (S.fw - img.naturalWidth * S.base) / 2; S.y = (S.fh - img.naturalHeight * S.base) / 2;
    $("ppStage").innerHTML = '<div class="pp-frame" id="ppFrame" style="width:' + S.fw + "px;height:" + S.fh + 'px"><img id="ppImg" alt=""><div class="pp-grid"></div></div>';
    $("ppImg").src = img.src;
    draw();
    $("ppApply").disabled = false;
    wireDrag();
  }

  function load(src, note) {
    var id = ++S.loadId;
    msg(note || "Loading the picture…");
    $("ppApply").disabled = true;
    var img = new Image();
    img.onload = function () { if (id !== S.loadId) return; msg(""); show(img); };
    img.onerror = function () { if (id !== S.loadId) return; msg("That picture could not be opened.", true); };
    img.src = src;
  }
  function loadBlob(blob) {
    if (!blob || !/^image\//.test(blob.type)) { msg("That isn't a picture.", true); return; }
    load(URL.createObjectURL(blob));
  }
  function loadLink(u) {
    u = (u || "").trim();
    if (!u) return;
    if (/^data:image\//i.test(u)) { load(u); return; }
    if (!/^https?:\/\//i.test(u)) { msg("Paste a web address that starts with http:// or https://", true); return; }
    var id = ++S.loadId;
    msg("Fetching the picture…"); $("ppApply").disabled = true;
    fetch("/api/image-proxy?u=" + encodeURIComponent(u), { credentials: "same-origin" }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.error || "That link didn't work"); });
      return r.blob();
    }).then(function (b) { if (id === S.loadId) { S.loadId--; loadBlob(b); } })
      .catch(function (e) { if (id === S.loadId) msg(e.message, true); });
  }

  function wireDrag() {
    var fr = $("ppFrame"), drag = null;
    fr.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, ox: S.x, oy: S.y }; fr.setPointerCapture(e.pointerId); fr.classList.add("is-drag"); });
    fr.addEventListener("pointermove", function (e) { if (!drag) return; S.x = drag.ox + e.clientX - drag.x; S.y = drag.oy + e.clientY - drag.y; draw(); });
    function end() { drag = null; fr.classList.remove("is-drag"); }
    fr.addEventListener("pointerup", end); fr.addEventListener("pointercancel", end);
    fr.addEventListener("wheel", function (e) {
      e.preventDefault();
      var r = fr.getBoundingClientRect();
      setZoom(Math.min(4, Math.max(1, S.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
  }

  function render() {
    // what the frame shows, at slide resolution (up to 2000px wide)
    var outW = Math.min(2000, Math.max(800, Math.round(S.fw * 2.4)));
    var outH = Math.round(outW / S.ratio);
    var scale = S.base * S.zoom;                          // frame px per image px
    var sx = -S.x / scale, sy = -S.y / scale, sw = S.fw / scale, sh = S.fh / scale;
    var c = document.createElement("canvas"); c.width = outW; c.height = outH;
    var g = c.getContext("2d"); g.imageSmoothingQuality = "high";
    g.drawImage(S.img, sx, sy, sw, sh, 0, 0, outW, outH);
    return new Promise(function (res) { c.toBlob(res, "image/jpeg", 0.88); });
  }

  function open(target, apply) {
    S.target = target; S.apply = apply; S.img = null;
    var r = target.getBoundingClientRect();
    S.ratio = r.width > 4 && r.height > 4 ? r.width / r.height : 1.5;
    $("ppStage").innerHTML = '<div class="pp-empty" id="ppEmpty">Pick a picture on the left.<br>Then drag it to position it and use the slider to zoom.</div>';
    $("ppApply").disabled = true; $("ppUrl").value = ""; $("ppFile").value = ""; msg("");
    // suggest a search from the card's own name
    var card = target.closest && target.closest(".pjx-card, .ss-pcard, article");
    var nm = card && card.querySelector(".pjx-nm, .ss-pc-nm, strong");
    var lc = card && card.querySelector(".pjx-lc");
    $("ppQuery").value = nm && !/^Project name$/i.test(nm.textContent.trim()) ? (nm.textContent.trim() + (lc ? " " + lc.textContent.trim() : "") + " building") : "";
    modal.classList.add("is-open");
    // start from the current photo (re-crop) when it is ours
    var cur = target.tagName === "IMG" ? target.getAttribute("src") : (getComputedStyle(target).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/) || [])[1];
    if (cur && /^(\/|https?:\/\/[^/]*\/(a|media)\/)/.test(cur.replace(location.origin, "")) && !/^data:/.test(cur)) load(cur.replace(location.origin, ""), "Opening the current photo…");
    setTimeout(function () { $("ppPaste").focus(); }, 50);
  }
  function close() { modal.classList.remove("is-open"); S.target = null; S.apply = null; }

  $("ppClose").addEventListener("click", close);
  modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal.classList.contains("is-open")) close(); });
  $("ppFile").addEventListener("change", function () { var f = this.files && this.files[0]; if (f) loadBlob(f); });
  var drop = $("ppDrop");
  ["dragenter", "dragover"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("is-over"); }); });
  ["dragleave", "drop"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove("is-over"); }); });
  drop.addEventListener("drop", function (e) {
    var f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) return loadBlob(f);
    var u = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
    if (u) loadLink(u);
  });
  // Ctrl+V anywhere in the dialog: a copied picture, or a copied link
  modal.addEventListener("paste", function (e) {
    if (e.target && (e.target.id === "ppUrl" || e.target.id === "ppQuery")) return;
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i].kind === "file" && /^image\//.test(items[i].type)) { e.preventDefault(); loadBlob(items[i].getAsFile()); return; }
    var t = e.clipboardData && e.clipboardData.getData("text/plain");
    if (t && /^(https?:|data:image\/)/i.test(t.trim())) { e.preventDefault(); $("ppUrl").value = t.trim(); loadLink(t); return; }
    var h = e.clipboardData && e.clipboardData.getData("text/html");
    var m = h && h.match(/<img[^>]+src="([^"]+)"/i);
    if (m) { e.preventDefault(); loadLink(m[1].replace(/&amp;/g, "&")); return; }
    msg("Nothing to paste. Right-click the picture and choose Copy image, then try again.", true);
  });
  $("ppLoad").addEventListener("click", function () { loadLink($("ppUrl").value); });
  $("ppUrl").addEventListener("keydown", function (e) { if (e.key === "Enter") loadLink(this.value); });
  function google() {
    var q = $("ppQuery").value.trim();
    window.open("https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(q || "building"), "_blank", "noopener");
    msg("Google Images opened in a new tab. Copy a picture there, come back and press Ctrl + V.");
  }
  $("ppGoogle").addEventListener("click", google);
  $("ppQuery").addEventListener("keydown", function (e) { if (e.key === "Enter") google(); });
  $("ppZoom").addEventListener("input", function () { if (S.img) setZoom(+this.value); });
  $("ppFit").addEventListener("click", function () { if (S.img) show(S.img); });
  window.addEventListener("resize", function () { if (S.img && modal.classList.contains("is-open")) show(S.img); });

  $("ppApply").addEventListener("click", function () {
    if (!S.img || !S.apply) return;
    $("ppApply").disabled = true; msg("Placing the photo…");
    var apply = S.apply;
    render().then(function (blob) {
      if (!blob) throw new Error("Could not make the picture");
      var file = new File([blob], "photo.jpg", { type: "image/jpeg" });
      close();
      apply(file);
    }).catch(function (e) {
      // a picture from a site that forbids reuse can't be read back - say so plainly
      msg((e && /tainted|insecure/i.test(e.message) ? "This picture can't be edited here. Download it to your computer and upload it instead." : (e && e.message) || "Something went wrong"), true);
      $("ppApply").disabled = false;
    });
  });

  window.HTLPhotoPicker = { open: open };
})();
