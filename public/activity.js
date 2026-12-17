/* User activity (Creator only): who signed in and what they changed.
   Data: GET /api/activity (Creator-only on the server too). */
(function () {
  "use strict";
  if (!window.__HTL_USER__ || window.__HTL_SHARE_TOKEN__ || window.__HTL_USER__.role !== "creator") return;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var css = document.createElement("style");
  css.textContent =
    ".act-people{display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:10px; margin:4px 0 18px;}" +
    ".act-person{border:1px solid var(--line); border-radius:12px; background:var(--surface); padding:12px 14px; cursor:pointer; text-align:left; font-family:var(--font-ui); color:var(--ink);}" +
    ".act-person:hover, .act-person.is-on{border-color:var(--accent); background:var(--accent-wash);}" +
    ".act-person b{display:block; font-size:.9rem;} .act-person small{display:block; color:var(--muted); font-size:.74rem; margin-top:3px; line-height:1.45;}" +
    ".act-person .act-role{font-size:.62rem; font-weight:700; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); margin-left:6px;}" +
    ".act-person.is-off{opacity:.55;}" +
    ".act-filters{display:flex; gap:12px; flex-wrap:wrap; align-items:flex-end; margin-bottom:14px;}" +
    ".act-filters label{display:flex; flex-direction:column; gap:4px; font-size:.7rem; font-weight:700; text-transform:uppercase; letter-spacing:.05em; color:var(--muted);}" +
    ".act-filters select, .act-filters input{border:1px solid var(--line-strong); border-radius:8px; padding:8px 10px; font-size:.86rem; background:var(--surface); color:var(--ink); font-family:var(--font-ui); text-transform:none; letter-spacing:0; font-weight:500; min-width:170px;}" +
    ".act-filters .act-q{flex:1; min-width:220px;} .act-filters .act-q input{width:100%;}" +
    ".act-list{border:1px solid var(--line); border-radius:14px; background:var(--surface); overflow:hidden;}" +
    ".act-day{padding:9px 16px; font-size:.7rem; font-weight:700; text-transform:uppercase; letter-spacing:.05em; color:var(--muted); background:var(--surface-sunken); border-bottom:1px solid var(--line);}" +
    ".act-row{display:grid; grid-template-columns:70px 34px 1fr; gap:12px; padding:12px 16px; border-bottom:1px solid var(--line); align-items:start;}" +
    ".act-row:last-child{border-bottom:0;}" +
    ".act-time{font-size:.78rem; color:var(--muted); padding-top:6px; font-variant-numeric:tabular-nums;}" +
    ".act-ico{width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:.9rem; background:var(--surface-sunken);}" +
    ".act-ico.is-in{background:#e6f4ea;} .act-ico.is-bad{background:var(--accent-wash);} .act-ico.is-share{background:#e8f0fe;}" +
    ".act-what{font-size:.88rem; line-height:1.45;} .act-what b{font-weight:700;}" +
    ".act-detail{font-size:.78rem; color:var(--muted); margin-top:3px; line-height:1.5;}" +
    ".act-detail .act-chip{display:inline-block; background:var(--surface-sunken); border-radius:6px; padding:1px 7px; margin:2px 4px 2px 0; color:var(--ink);}" +
    ".act-empty{padding:28px; text-align:center; color:var(--muted); font-size:.88rem;}" +
    ".act-more{text-align:center; margin:14px 0 30px;}";
  document.head.appendChild(css);

  var state = { before: null, loading: false, people: [] };
  var LIST = { projects: "the Project list", masterText: "master deck text" };

  function fmtTime(d) { return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
  function dayLabel(d) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var x = new Date(d); x.setHours(0, 0, 0, 0);
    var diff = Math.round((t - x) / 864e5);
    if (diff === 0) return "Today";
    if (diff === 1) return "Yesterday";
    return d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "short", year: t.getFullYear() === d.getFullYear() ? undefined : "numeric" });
  }
  function ago(iso) {
    if (!iso) return "never";
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    var d = Math.round(s / 86400);
    return d === 1 ? "yesterday" : d + " days ago";
  }
  function chips(list, max) {
    if (!list || !list.length) return "";
    max = max || 8;
    var h = list.slice(0, max).map(function (x) { return '<span class="act-chip">' + esc(x) + "</span>"; }).join("");
    return h + (list.length > max ? " +" + (list.length - max) + " more" : "");
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  // one sentence per entry, plus a detail line
  function describe(a) {
    var who = "<b>" + esc(a.name || a.username || "Someone") + "</b>", t = "<b>" + esc(a.target || "") + "</b>", d = a.detail || {};
    var own = d.owner ? " (" + esc(d.owner) + "’s deck)" : "";
    switch (a.action) {
      case "signin": return { ico: "&#8594;", cls: "is-in", what: who + " signed in", det: "" };
      case "signout": return { ico: "&#8592;", cls: "", what: who + " signed out", det: "" };
      case "signin_failed": return { ico: "!", cls: "is-bad", what: "Failed sign-in as " + who, det: esc(d.reason || "") + (a.ip ? " · from " + esc(a.ip) : "") };
      case "deck_create": return { ico: "+", cls: "", what: who + " created the deck " + t, det: d.slides ? plural(d.slides, "slide") + (d.client ? " · for " + esc(d.client) : "") : "" };
      case "deck_edit": {
        var parts = [];
        if (d.slides && d.slides.length) parts.push("Edited " + chips(d.slides));
        if (d.added && d.added.length) parts.push("Added " + chips(d.added));
        if (d.removed && d.removed.length) parts.push("Removed " + chips(d.removed));
        if (d.reordered) parts.push("Changed the slide order");
        if (d.shared && d.shared.length) parts.push("<b>Updated in all decks:</b> " + chips(d.shared));
        return { ico: "&#9998;", cls: "", what: who + " edited " + t + own, det: parts.join("<br>") };
      }
      case "deck_rename": return { ico: "&#9998;", cls: "", what: who + " renamed a deck to " + t + own, det: "was “" + esc(d.from || "") + "”" };
      case "deck_archive": return { ico: "&#128451;", cls: "", what: who + " archived " + t + own, det: "" };
      case "deck_unarchive": return { ico: "&#128451;", cls: "", what: who + " restored " + t + " from the archive" + own, det: "" };
      case "deck_duplicate": return { ico: "&#10697;", cls: "", what: who + " made a copy: " + t, det: "from “" + esc(d.from || "") + "”" };
      case "deck_finalize": return { ico: "&#10003;", cls: "is-share", what: who + " finalized " + t + " (version " + esc(d.version) + ")", det: "Share link " + esc(d.link || "") + (d.mode === "replace" ? " · replaced the previous version on the same link" : "") };
      case "link_revoke": return { ico: "&#10005;", cls: "is-bad", what: who + " switched off a share link of " + t, det: esc(d.link || "") };
      case "link_restore": return { ico: "&#8635;", cls: "is-share", what: who + " switched a share link of " + t + " back on", det: esc(d.link || "") };
      case "doc_add": return { ico: "+", cls: "", what: who + " added to " + (LIST[a.target] || esc(a.target)), det: chips(d.items) };
      case "doc_edit": return { ico: "&#9998;", cls: "", what: who + " edited " + (LIST[a.target] || esc(a.target)), det: chips(d.items) };
      case "doc_delete": return { ico: "&#10005;", cls: "is-bad", what: who + " deleted from " + (LIST[a.target] || esc(a.target)), det: chips([d.item]) };
      case "user_create": return { ico: "+", cls: "", what: who + " created the account " + t, det: esc(d.name || "") + " · " + (d.role === "creator" ? "Creator" : "User") };
      case "user_update": {
        var u = [];
        if (d.password) u.push("reset the password");
        if (d.role) u.push("changed role " + (d.role.from === "creator" ? "Creator" : "User") + " → " + (d.role.to === "creator" ? "Creator" : "User"));
        if (d.active === false) u.push("switched the account off");
        if (d.active === true) u.push("switched the account back on");
        if (d.name) u.push("renamed to " + esc(d.name));
        return { ico: "&#9881;", cls: "", what: who + " changed the account " + t, det: u.join(" · ") };
      }
    }
    return { ico: "•", cls: "", what: who + " " + esc(a.action) + " " + t, det: "" };
  }

  function renderPeople() {
    var cur = $("actUser").value;
    $("actPeople").innerHTML = state.people.map(function (p) {
      return '<button type="button" class="act-person' + (p.id === cur ? " is-on" : "") + (p.active ? "" : " is-off") + '" data-person="' + esc(p.id) + '">' +
        "<b>" + esc(p.name) + '<span class="act-role">' + (p.role === "creator" ? "Creator" : "User") + (p.active ? "" : " · off") + "</span></b>" +
        "<small>Last signed in: " + ago(p.last_signin) + (p.last_signin ? " (" + new Date(p.last_signin).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + ")" : "") +
        "<br>" + plural(p.changes_7d || 0, "change") + " in the last 7 days</small></button>";
    }).join("");
    var sel = $("actUser"), keep = sel.value;
    sel.innerHTML = '<option value="">Everyone</option>' + state.people.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + "</option>"; }).join("");
    sel.value = keep;
  }

  var lastDay = null;
  function render(items, append) {
    var list = $("actList");
    if (!append) { list.innerHTML = ""; lastDay = null; }
    if (!append && !items.length) { list.innerHTML = '<div class="act-empty">Nothing here for these filters.</div>'; return; }
    var h = "";
    items.forEach(function (a) {
      var d = new Date(a.at), day = dayLabel(d);
      if (day !== lastDay) { h += '<div class="act-day">' + esc(day) + "</div>"; lastDay = day; }
      var x = describe(a);
      h += '<div class="act-row"><div class="act-time" title="' + esc(d.toLocaleString()) + '">' + fmtTime(d) + '</div><div class="act-ico ' + x.cls + '">' + x.ico + "</div>" +
        '<div><div class="act-what">' + x.what + "</div>" + (x.det ? '<div class="act-detail">' + x.det + "</div>" : "") + "</div></div>";
    });
    list.insertAdjacentHTML("beforeend", h);
  }

  function load(append) {
    if (state.loading) return;
    state.loading = true;
    var p = new URLSearchParams();
    if ($("actUser").value) p.set("user", $("actUser").value);
    if ($("actGroup").value) p.set("group", $("actGroup").value);
    if (+$("actDays").value) p.set("days", $("actDays").value);
    if ($("actQ").value.trim()) p.set("q", $("actQ").value.trim());
    if (append && state.before) p.set("before", state.before);
    if (!append) $("actList").innerHTML = '<div class="act-empty">Loading…</div>';
    fetch("/api/activity?" + p.toString(), { credentials: "same-origin" }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Could not load the activity"); return j; });
    }).then(function (j) {
      state.people = j.people || []; renderPeople();
      render(j.items || [], append);
      state.before = j.items && j.items.length ? j.items[j.items.length - 1].id : null;
      $("actMore").hidden = !j.more;
    }).catch(function (e) {
      $("actList").innerHTML = '<div class="act-empty">' + esc(e.message) + "</div>";
    }).then(function () { state.loading = false; });
  }

  ["actUser", "actGroup", "actDays"].forEach(function (id) { $(id).addEventListener("change", function () { load(false); }); });
  var qt = null;
  $("actQ").addEventListener("input", function () { clearTimeout(qt); qt = setTimeout(function () { load(false); }, 300); });
  $("actMore").addEventListener("click", function () { load(true); });
  $("actPeople").addEventListener("click", function (e) {
    var b = e.target.closest("[data-person]");
    if (!b) return;
    var id = b.getAttribute("data-person");
    $("actUser").value = $("actUser").value === id ? "" : id;
    load(false);
  });

  // load whenever the screen is opened
  new MutationObserver(function () {
    if (document.body.getAttribute("data-screen") === "activity") load(false);
  }).observe(document.body, { attributes: true, attributeFilter: ["data-screen"] });
})();
