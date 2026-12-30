// Build db/projects_seed.json (the starting Project list) from the HTL projects workbook.
// Usage: node tools/build_projects_seed.js path/to/workbook.xlsx
const fs = require("fs");
const path = require("path");
const XLSX = require("xlsx");
const { fromWorkbook } = require("../public/project-import.js");
const file = process.argv[2];
if (!file) { console.error("usage: node tools/build_projects_seed.js workbook.xlsx"); process.exit(1); }
const wb = XLSX.read(fs.readFileSync(file), { type: "buffer", cellDates: true });
const { rows, report, skipped } = fromWorkbook(XLSX, wb);
fs.writeFileSync(path.join(__dirname, "..", "db", "projects_seed.json"), JSON.stringify(rows));
report.forEach((r) => console.log(`${r.sheet}: ${r.added} added, ${r.merged} merged into earlier rows`));
console.log("not read:", skipped.join(", "));
console.log("total projects:", rows.length);
