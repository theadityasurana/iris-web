// Builds the CSVs for the public "USA jobs" Google Sheet (IMPORTDATA, one CSV per tab).
// 1) supabase db query --linked "$(node scripts/build-us-sheets.mjs)" > /tmp/us.json
// 2) node scripts/build-us-sheets.mjs /tmp/us.json public/sheets/us   (then push)
// Big cities are split across several tabs of at most TAB_ROWS rows, cut at domain boundaries
// (a domain bigger than that is split in parts). Huge tabs made the sheet crawl to open.
// tabs.json lists every tab (name, csv, domains, counts) and drives the sheet layout.
import fs from 'fs';
import { buildCsv } from './build-bengaluru-sheet.mjs';

const TAB_ROWS = 3000;

export const US_TABS = [
  ['New York', 'new-york', ['new york', 'brooklyn', 'manhattan', 'new york city', 'nyc']],
  ['San Francisco', 'san-francisco', ['san francisco', 'south san francisco']],
  ['Bay Area', 'bay-area', ['palo alto', 'san jose', 'mountain view', 'sunnyvale', 'santa clara', 'menlo park', 'cupertino', 'redwood city', 'pleasanton', 'oakland', 'fremont', 'san mateo', 'berkeley', 'milpitas', 'foster city', 'san carlos', 'emeryville', 'burlingame', 'los gatos', 'san ramon']],
  ['Los Angeles', 'los-angeles', ['los angeles', 'hawthorne', 'torrance', 'santa monica', 'culver city', 'el segundo', 'pasadena', 'burbank', 'long beach', 'glendale', 'playa vista', 'irvine']],
  ['Seattle', 'seattle', ['seattle', 'bellevue', 'redmond', 'kirkland']],
  ['Austin', 'austin', ['austin']],
  ['Boston', 'boston', ['boston', 'cambridge', 'somerville', 'waltham']],
  ['Chicago', 'chicago', ['chicago']],
  ['Washington DC', 'washington-dc', ['washington dc', 'washington d.c.', 'arlington', 'reston', 'mclean', 'herndon', 'bethesda', 'alexandria']],
  ['Dallas', 'dallas', ['dallas', 'fort worth', 'plano', 'irving', 'frisco']],
  ['Denver', 'denver', ['denver', 'boulder']],
  ['Atlanta', 'atlanta', ['atlanta']],
];
export const US_QUERY = `select id, company_name, title, experience, coalesce(posted_at, created_at::date) added, loc_cities from jobs where loc_countries @> array['United States'] and loc_cities && array[${US_TABS.flatMap(t => t[2]).map(c => `'${c}'`).join(',')}] and coalesce(status,'') not in ('closed','expired','inactive')`;

// Pack a city's domain sections (header line + rows) into tabs of <= TAB_ROWS lines.
export function packTabs(csv) {
  const sections = [];
  for (const line of csv.trimEnd().split('\n')) {
    const m = line.match(/^"?(.+?)  ·  (\d+) roles/);
    if (m) sections.push({ domain: m[1], rows: [] });
    else sections[sections.length - 1].rows.push(line);
  }
  const chunks = []; // a domain too big for one tab becomes several chunks
  for (const s of sections) {
    const n = Math.ceil(s.rows.length / (TAB_ROWS - 1));
    for (let i = 0; i < n; i++) {
      const rows = s.rows.slice(i * (TAB_ROWS - 1), (i + 1) * (TAB_ROWS - 1));
      chunks.push({ domain: s.domain, part: n > 1 ? `${i + 1}/${n}` : '', total: s.rows.length, rows });
    }
  }
  const tabs = [];
  let cur = null;
  for (const c of chunks) {
    if (!cur || cur.lines + c.rows.length + 1 > TAB_ROWS) tabs.push(cur = { chunks: [], lines: 0 });
    cur.chunks.push(c); cur.lines += c.rows.length + 1;
  }
  const q = s => /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  return tabs.map(t => ({
    roles: t.chunks.reduce((a, c) => a + c.rows.length, 0),
    domains: t.chunks.map(c => c.domain + (c.part ? ` (part ${c.part})` : '')),
    csv: t.chunks.map(c => [q(`${c.domain}${c.part ? ` (part ${c.part})` : ''}  ·  ${c.total} roles`) + ',,,,,', ...c.rows].join('\n')).join('\n') + '\n',
  }));
}

import { fileURLToPath } from 'url';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , src, outDir] = process.argv;
  if (!src) { console.log(US_QUERY); process.exit(0); }
  const raw = fs.readFileSync(src, 'utf8');
  const rows = JSON.parse(raw.slice(raw.indexOf('{'))).rows;
  fs.mkdirSync(outDir, { recursive: true });
  // Legacy *-partN.csv / single-city files stay until the sheet stops importing them.
  for (const f of fs.readdirSync(outDir)) if (/-\d+\.csv$/.test(f) || f === "tabs.json") fs.unlinkSync(`${outDir}/${f}`);
  const manifest = [];
  for (const [name, slug, cities] of US_TABS) {
    const set = new Set(cities);
    const mine = rows.filter(r => (r.loc_cities || []).some(c => set.has(String(c).toLowerCase())));
    const { csv, jobs } = buildCsv(mine, `usa-sheet-${slug}`);
    const tabs = packTabs(csv);
    tabs.forEach((t, i) => {
      const file = tabs.length === 1 ? `${slug}.csv` : `${slug}-${i + 1}.csv`;
      fs.writeFileSync(`${outDir}/${file}`, t.csv);
      manifest.push({ city: name, slug, tab: tabs.length === 1 ? name : `${name} ${i + 1}`, part: i + 1, of: tabs.length, file, roles: t.roles, domains: t.domains, mb: +(t.csv.length / 1e6).toFixed(2) });
    });
    console.log(`${name}: ${jobs.length} roles, ${new Set(jobs.map(j => j.co)).size} companies → ${tabs.length} tab(s): ${tabs.map(t => t.roles).join(' + ')}`);
  }
  fs.writeFileSync(`${outDir}/tabs.json`, JSON.stringify(manifest, null, 1) + '\n');
}
