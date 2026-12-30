/* Project list from an Excel workbook.
 *
 * Reads every project sheet of the HTL projects workbook (Master, New
 * Projects, Ongoing projects, Top Projects, the sector sheets, ...) and turns
 * them into one list of project rows for the app's Project list.
 *
 *  - Each sheet's header row is found by its column names, so sheets with a
 *    title above the table, or a second table lower down ("AUTOMATIC NEW
 *    PROJECTS FROM MASTER"), are read correctly.
 *  - The same project appearing on several sheets becomes one row: the first
 *    sheet (the Master) wins, later sheets only fill in what is missing
 *    (e.g. Keys from the Hospitality sheet, MW from Data Centers).
 *  - Logs, the PQ form and contact details (phone numbers, e-mails, contact
 *    people) are never read.
 *
 * Used by the "Replace from Excel" button on the Project list (browser) and
 * by tools/build_projects_seed.js (Node) for the starting list.
 */
(function (root) {
  "use strict";

  var SKIP_SHEET = /log|pq form|^all projects consolidated/i;
  // sheets read first: their values win over the same project on later sheets
  var ORDER = [/final consolidated master/i, /^new projects/i, /^ongoing/i, /^top projects/i];

  // column name (lower-case, spaces squeezed) -> field
  var COLS = {
    "project name": "project_name", "project name(s)": "project_name", "project title": "project_name", "project / client": "project_name",
    "client name": "client_name",
    "third party": "third_party",
    "sector": "sector",
    "job sector": "project_type", "business type": "project_type", "segment": "project_type",
    "city": "city", "region": "city_alt", "branch": "city_alt",
    "location": "location", "site location": "location",
    "scope of work / services executed": "scope", "scope": "scope", "htl scope of work": "scope", "scope of work": "scope",
    "project area (sq. ft.)": "area_sqft", "area (sq.ft.)": "area_sqft", "area (sq.ft)": "area_sqft", "area (sq. ft.)": "area_sqft",
    "phase / mw / gw": "capacity", "phase mw": "capacity", "capacity (mw)": "capacity_mw",
    "number of keys": "keys", "keys": "keys",
    "number of beds": "beds", "beds": "beds",
    "clean rooms": "clean_rooms",
    "manager": "manager", "project manager": "manager",
    "consultant": "consultant", "architect": "architect", "pmc": "pmc",
    "project start date": "start_date", "start date": "start_date",
    "project end date": "end_date", "end date": "end_date",
    "total project value (₹)": "value_inr", "total value (₹)": "value_inr", "project value (₹)": "value_inr",
    "contract value at end (₹)": "value_end_inr", "contract value at start (₹)": "value_start_inr",
    "value (₹ cr)": "value_cr",
    "project status": "status", "status": "status", "status(ongoing/ closed/ complete)": "status",
    "remarks": "remarks", "remark": "remarks", "notes": "remarks",
    "project id": "source_id"
  };
  var NUM = { area_sqft: 1, keys: 1, beds: 1, clean_rooms: 1, value_inr: 1, value_end_inr: 1, value_start_inr: 1, value_cr: 1, capacity_mw: 1 };

  function key(s) { return String(s == null ? "" : s).toLowerCase().replace(/\s+/g, " ").trim(); }
  function txt(v) {
    if (v == null) return "";
    if (v instanceof Date) return isNaN(v) ? "" : v.toISOString().slice(0, 10);
    return String(v).replace(/\s+/g, " ").trim();
  }
  function num(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? v : null;
    var s = String(v).replace(/[₹,\s]/g, "").replace(/cr$/i, "");
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    return parseFloat(s);
  }
  function date(v) {
    if (v == null || v === "") return "";
    if (v instanceof Date) return isNaN(v) ? "" : new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (typeof v === "number" && v > 20000 && v < 80000) { // Excel serial date
      return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
    }
    var s = String(v).trim(), m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[1] + "-" + m[2] + "-" + m[3];
    if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
    return "";
  }
  function norm(s) { return String(s || "").toLowerCase().replace(/\(closed\)|- ?on ?going/g, "").replace(/[^a-z0-9]/g, ""); }
  function sameName(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return false;
    return a === b || (Math.min(a.length, b.length) >= 6 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0));
  }
  function sheetSector(name) {
    var n = name.replace(/\band\b/gi, "&").replace(/\s+/g, " ").trim();
    if (/data cent/i.test(n)) return "Data Centres";
    if (/^hospitals?$/i.test(n)) return "Healthcare & Hospitals";
    return n.replace(/\b\w/g, function (c) { return c.toUpperCase(); }).replace(/\bCre\b/, "CRE").replace(/\bBfsi\b/, "BFSI");
  }
  // deck groupings and spelling variants -> the register's sector names
  function cleanSector(r) {
    var s = r.sector;
    if (!s) return;
    var m = s.match(/^region:\s*(.+)$/i);
    if (m) { if (!r.city) r.city = m[1]; delete r.sector; return; }
    if (/^(ongoing projects|mep \(integrated\)|fit-?out|labs & commercial)/i.test(s)) { delete r.sector; return; }
    var alias = {
      "corporate real estate (cre)": "CRE", "high-rise residential": "Residential", "warehousing & logistics": "Logistics & Warehousing",
      "commercial": "Commercial / Other", "data centre": "Data Centres", "data center": "Data Centres", "data centers": "Data Centres"
    };
    var a = alias[key(s)];
    if (a) r.sector = a;
  }
  function status(v, row, sheet) {
    var s = key(v);
    if (/new win/.test(s)) return "New Win";
    if (/ongoing|on going|in progress|wip/.test(s)) return "Ongoing";
    if (/closed|complete/.test(s)) return "Completed";
    if (/^ongoing/i.test(sheet)) return "Ongoing";
    if (row.end_date && row.end_date < new Date().toISOString().slice(0, 10)) return "Completed";
    return "Unknown";
  }

  // which columns a row maps to; null when the row isn't a header row
  function headerMap(cells) {
    var map = {}, hits = 0;
    cells.forEach(function (c, i) {
      var f = COLS[key(c)];
      if (f && !(f in map)) { map[f] = i; hits++; }
    });
    var named = ("project_name" in map) || ("client_name" in map);
    return named && hits >= 3 ? map : null;
  }

  function rowFrom(cells, map, sheet) {
    var raw = {};
    Object.keys(map).forEach(function (f) { raw[f] = cells[map[f]]; });
    var r = {};
    ["project_name", "client_name", "third_party", "sector", "project_type", "city", "location", "scope", "capacity",
      "manager", "consultant", "architect", "pmc", "remarks", "source_id"].forEach(function (f) {
      var v = txt(raw[f]);
      if (v && v !== "—" && v !== "-" && !/^(needs review|n\/?a|tbd|unknown)$/i.test(v)) r[f] = v;
    });
    if (!r.city && raw.city_alt) { var c = txt(raw.city_alt); if (c) r.city = c; }
    Object.keys(NUM).forEach(function (f) { var v = num(raw[f]); if (v != null && v !== 0) r[f] = v; });
    var sd = date(raw.start_date), ed = date(raw.end_date);
    if (sd) r.start_date = sd;
    if (ed) r.end_date = ed;
    // value in ₹ crore
    var inr = r.value_inr || r.value_end_inr || r.value_start_inr;
    if (r.value_cr == null && inr) r.value_cr = Math.round(inr / 1e5) / 100;
    delete r.value_inr; delete r.value_end_inr; delete r.value_start_inr;
    if (r.capacity_mw) { if (!r.capacity) r.capacity = r.capacity_mw + " MW"; delete r.capacity_mw; }
    if (r.keys) r.keys = Math.round(r.keys);
    else if (raw.keys != null && /^\s*\d[\d,]*\s*\+?\s*$/.test(String(raw.keys))) r.keys = String(raw.keys).replace(/\s|,/g, "");
    if (r.beds) r.beds = Math.round(r.beds);
    if (r.clean_rooms) r.clean_rooms = Math.round(r.clean_rooms);
    if (!r.project_name) r.project_name = r.client_name ? r.client_name + (r.capacity ? " " + r.capacity : "") : "";
    if (!r.project_name) return null;
    cleanSector(r);
    if (!r.sector && !/master|new projects|ongoing|top projects|client ref/i.test(sheet)) r.sector = sheetSector(sheet);
    if (r.start_date) r.year = parseInt(r.start_date.slice(0, 4), 10);
    r.status = status(raw.status, r, sheet);
    return r;
  }

  // XLSX: the SheetJS library; wb: a workbook it read (with cellDates: true)
  function fromWorkbook(XLSX, wb) {
    var names = wb.SheetNames.slice().filter(function (n) { return !SKIP_SHEET.test(n); });
    names.sort(function (a, b) {
      var ia = ORDER.findIndex(function (re) { return re.test(a); }), ib = ORDER.findIndex(function (re) { return re.test(b); });
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    var out = [], byId = {}, byName = {}, byNameOnly = {}, report = [];
    names.forEach(function (sheet) {
      var grid = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, raw: true, defval: null, blankrows: false });
      var map = null, added = 0, merged = 0, seenHere = {};
      grid.forEach(function (cells) {
        if (!cells || !cells.some(function (c) { return c != null && String(c).trim() !== ""; })) return;
        var h = headerMap(cells);
        if (h) { map = h; return; }
        if (!map) return;
        if (cells.filter(function (c) { return c != null && String(c).trim() !== ""; }).length === 1 && /do not type|automatic/i.test(cells.join(" "))) return;
        var r = rowFrom(cells, map, sheet);
        if (!r) return;
        var nk = norm(r.project_name) + "|" + norm(r.city || "");
        // a Project ID only counts when the name agrees too: some sheets reuse
        // the same ID numbers for different projects
        var idHit = r.source_id && byId[r.source_id];
        if (idHit && !sameName(idHit.project_name, r.project_name)) idHit = null;
        var hit = idHit || byName[nk];
        // a row without a city (or one matching a row without a city) matches on the name alone
        if (!hit) { var only = byNameOnly[norm(r.project_name)]; if (only && (!r.city || !only.city)) hit = only; }
        if (hit && !seenHere[hit.__n]) {      // same project from an earlier sheet: fill gaps only
          Object.keys(r).forEach(function (f) {
            if (f === "status") { if (hit.status === "Unknown" && r.status !== "Unknown") hit.status = r.status; return; }
            if (hit[f] == null || hit[f] === "") hit[f] = r[f];
          });
          merged++;
          return;
        }
        r.__n = out.length;
        seenHere[r.__n] = 1;
        out.push(r);
        if (r.source_id) byId[r.source_id] = r;
        if (!byName[nk]) byName[nk] = r;
        if (!byNameOnly[norm(r.project_name)]) byNameOnly[norm(r.project_name)] = r;
        added++;
      });
      if (added || merged) report.push({ sheet: sheet, added: added, merged: merged });
    });
    // stable ids the app uses for each row
    var used = {};
    out.forEach(function (r, i) {
      delete r.__n;
      var id = r.source_id && /^[A-Za-z0-9_.\-]{1,40}$/.test(r.source_id) && !used[r.source_id] ? r.source_id : "P" + String(i + 1).padStart(5, "0");
      used[id] = 1;
      r.id = id;
    });
    var skipped = wb.SheetNames.filter(function (n) { return !report.some(function (x) { return x.sheet === n; }); });
    return { rows: out, report: report, skipped: skipped };
  }

  var api = { fromWorkbook: fromWorkbook };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HTLProjectImport = api;
})(this);
