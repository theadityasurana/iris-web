// Splits a city sheet CSV into tabs of <= 3,000 rows (same packing as the USA sheet), so
// the Google Sheet stays quick to open. Run after build-bengaluru-sheet.mjs:
//   node scripts/split-sheet-csv.mjs public/sheets/bengaluru-jobs.csv
// writes bengaluru-jobs-1.csv, bengaluru-jobs-2.csv, … next to it and prints each tab's domains.
// If the number of tabs changes, the Google Sheet's tabs must be updated to match.
import fs from 'fs';
import { packTabs } from './build-us-sheets.mjs';

const src = process.argv[2];
const base = src.replace(/\.csv$/, '');
for (const f of fs.readdirSync(base.slice(0, base.lastIndexOf('/')))) {
  const p = `${base.slice(0, base.lastIndexOf('/'))}/${f}`;
  if (p.startsWith(`${base}-`) && /-\d+\.csv$/.test(p)) fs.unlinkSync(p);
}
const tabs = packTabs(fs.readFileSync(src, 'utf8'));
tabs.forEach((t, i) => {
  fs.writeFileSync(`${base}-${i + 1}.csv`, t.csv);
  console.log(`${base}-${i + 1}.csv: ${t.roles} roles · ${t.domains.join(', ')}`);
});
