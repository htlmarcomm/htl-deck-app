/* Project list > "Replace from Excel" (Creators only).
 *
 * A Creator picks the updated HTL projects workbook. The app reads every
 * project sheet (see project-import.js), shows what it found, and only after
 * "Replace the list" swaps the whole Project list for the new one, for
 * everyone. A backup of the current list can be downloaded first.
 */
(function () {
  if (window.__HTL_SHARE_TOKEN__) return;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function isCreator() { var u = window.__HTL_USER__; return !!u && u.role === "creator"; }
  var libs = {};
  function loadScript(src) {
    return libs[src] || (libs[src] = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { rej(new Error("Could not load " + src)); };
      document.head.appendChild(s);
    }));
  }

  var css = document.createElement("style");
  css.textContent =
    ".prx-back{position:fixed; inset:0; z-index:1000; background:rgba(17,17,17,.45); display:flex; align-items:center; justify-content:center; padding:20px;}" +
    ".prx{background:var(--surface,#fff); color:var(--ink,#111); border-radius:16px; width:min(620px,100%); max-height:calc(100vh - 40px); overflow:auto; padding:24px 26px; box-shadow:0 24px 60px rgba(0,0,0,.3);}" +
    ".prx h3{margin:0 0 6px; font-size:1.2rem;}" +
    ".prx p{margin:6px 0; font-size:.9rem; line-height:1.5; color:var(--muted,#555);}" +
    ".prx table{width:100%; border-collapse:collapse; margin:12px 0; font-size:.84rem;}" +
    ".prx th, .prx td{text-align:left; padding:6px 8px; border-bottom:1px solid var(--line,#e5e7eb);}" +
    ".prx td.n, .prx th.n{text-align:right; font-variant-numeric:tabular-nums;}" +
    ".prx .prx-big{font-size:1rem; color:var(--ink,#111); margin:10px 0;}" +
    ".prx .prx-warn{background:#fff7ed; border:1px solid #fed7aa; color:#9a3412; border-radius:10px; padding:10px 12px;}" +
    ".prx .prx-foot{display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap; margin-top:16px;}" +
    ".prx .prx-msg{font-size:.85rem; margin-top:10px; color:var(--accent,#e5222a); min-height:1em;}";
  document.head.appendChild(css);

  function addButton() {
    var add = $("pdbAdd");
    if (!add || $("pdbReplace")) return;
    var b = document.createElement("label");
    b.className = "btn"; b.id = "pdbReplace";
    b.title = "Replace the whole Project list with an updated Excel file";
    b.innerHTML = 'Replace from Excel<input type="file" accept=".xlsx,.xlsm,.xls" hidden>';
    b.hidden = !isCreator();
    add.parentNode.insertBefore(b, add);
    b.querySelector("input").addEventListener("change", function () {
      var f = this.files && this.files[0];
      this.value = "";
      if (f) read(f);
    });
  }

  function modal(html) {
    close();
    var back = document.createElement("div");
    back.className = "prx-back"; back.id = "prxBack";
    back.innerHTML = '<div class="prx" role="dialog" aria-modal="true">' + html + "</div>";
    document.body.appendChild(back);
    return back.firstChild;
  }
  function close() { var m = $("prxBack"); if (m) m.remove(); }

  function read(file) {
    modal('<h3>Reading ' + esc(file.name) + '…</h3><p>This takes a few seconds for a large workbook.</p>');
    Promise.all([loadScript("/vendor/xlsx.full.min.js"), loadScript("/project-import.js"), file.arrayBuffer()]).then(function (a) {
      var wb = window.XLSX.read(a[2], { type: "array", cellDates: true });
      var res = window.HTLProjectImport.fromWorkbook(window.XLSX, wb);
      if (!res.rows.length) throw new Error("No project rows were found. The sheets need a header row with columns like Client Name and Project Name.");
      preview(file, res);
    }).catch(function (e) {
      modal('<h3>Could not read this file</h3><p>' + esc(e && e.message || e) + '</p><div class="prx-foot"><button type="button" class="btn" data-x>Close</button></div>')
        .querySelector("[data-x]").addEventListener("click", close);
    });
  }

  function currentRows(db) {
    return db.collection("projects").get().then(function (snap) {
      var ids = [], rows = [];
      snap.docs.forEach(function (d) { ids.push(d.id); ((d.data() || {}).rows || []).forEach(function (r) { rows.push(r); }); });
      return { ids: ids, rows: rows };
    });
  }

  function preview(file, res) {
    var box = modal('<h3>Replace the Project list?</h3><p>Checking the current list…</p>');
    window.claude.use("db").then(function (db) {
      return currentRows(db).then(function (cur) {
        var byStatus = {};
        res.rows.forEach(function (r) { byStatus[r.status] = (byStatus[r.status] || 0) + 1; });
        box = modal(
          '<h3>Replace the Project list?</h3>' +
          '<p class="prx-big">The new file has <b>' + res.rows.length.toLocaleString() + '</b> projects. The list now has ' + cur.rows.length.toLocaleString() + '.</p>' +
          '<table><thead><tr><th>Sheet</th><th class="n">New projects</th><th class="n">Same project, details added</th></tr></thead><tbody>' +
          res.report.map(function (r) { return '<tr><td>' + esc(r.sheet) + '</td><td class="n">' + r.added + '</td><td class="n">' + r.merged + '</td></tr>'; }).join("") +
          '</tbody></table>' +
          (res.skipped.length ? '<p>Not read (no projects, or logs and forms): ' + esc(res.skipped.join(", ")) + '.</p>' : "") +
          '<p>' + Object.keys(byStatus).map(function (k) { return esc(k) + ": " + byStatus[k].toLocaleString(); }).join(" · ") + '</p>' +
          '<p class="prx-warn">Everyone will see the new list straight away. Edits made to projects inside the app since the last upload will be replaced by what is in the Excel. Slides already made are not changed.</p>' +
          '<div class="prx-foot">' +
            '<button type="button" class="btn" data-backup>Download current list (backup)</button>' +
            '<button type="button" class="btn" data-x>Cancel</button>' +
            '<button type="button" class="btn btn--accent" data-go>Replace the list</button>' +
          '</div><div class="prx-msg"></div>');
        box.querySelector("[data-x]").addEventListener("click", close);
        box.querySelector("[data-backup]").addEventListener("click", function () {
          var blob = new Blob([JSON.stringify(cur.rows, null, 1)], { type: "application/json" });
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "project-list-backup-" + new Date().toISOString().slice(0, 10) + ".json";
          document.body.appendChild(a); a.click(); a.remove();
        });
        box.querySelector("[data-go]").addEventListener("click", function () { replace(db, cur, res.rows, box); });
      });
    }).catch(function (e) {
      modal('<h3>Could not open the Project list</h3><p>' + esc(e && (e.message || e.code) || e) + '</p><div class="prx-foot"><button type="button" class="btn" data-x>Close</button></div>')
        .querySelector("[data-x]").addEventListener("click", close);
    });
  }

  function replace(db, cur, rows, box) {
    var msg = box.querySelector(".prx-msg");
    box.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
    var stamp = new Date().toISOString(), who = (window.__HTL_USER__ || {}).username || "";
    var jobs = [];
    for (var i = 0; i < rows.length; i += 100) {
      jobs.push({ id: "c" + String(i / 100 + 1).padStart(3, "0"), rows: rows.slice(i, i + 100) });
    }
    var keep = {}; jobs.forEach(function (j) { keep[j.id] = 1; });
    var extra = cur.ids.filter(function (id) { return !keep[id]; });
    var done = 0, total = jobs.length + extra.length;
    var p = Promise.resolve();
    jobs.forEach(function (j) {
      p = p.then(function () { return db.doc("projects/" + j.id).set({ rows: j.rows, imported_by: who, imported_at: stamp }); })
        .then(function () { done++; msg.textContent = "Saving… " + Math.round(done / total * 100) + "%"; });
    });
    extra.forEach(function (id) {
      p = p.then(function () { return db.doc("projects/" + id).delete(); }).then(function () { done++; });
    });
    p.then(function () {
      box.innerHTML = '<h3>Done</h3><p class="prx-big">The Project list now has <b>' + rows.length.toLocaleString() + '</b> projects.</p>' +
        '<div class="prx-foot"><button type="button" class="btn btn--accent" data-x>Close</button></div>';
      box.querySelector("[data-x]").addEventListener("click", close);
    }).catch(function (e) {
      msg.textContent = "Stopped: " + (e && (e.message || e.code) || "error") + ". Part of the list may be updated; try again with the same file.";
      box.querySelectorAll("button").forEach(function (b) { b.disabled = false; });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addButton); else addButton();
})();
