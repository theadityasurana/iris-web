/**
 * Iris job sheets: fills each tab's hidden columns H:M from irisjobs.live/sheets/*.csv.
 * Replaces IMPORTDATA, which Google throttles per account ("Loading data may take a while
 * because of the large number of requests…"). Viewers see plain values, so the sheet opens
 * instantly; the visible columns A:F keep their formulas that read H:M.
 *
 * Install (once per spreadsheet): Extensions → Apps Script → paste this file → Save →
 * run `setup` → allow access. It refreshes now, then every 6 hours. The same code works in
 * every Iris sheet: it picks the tabs by spreadsheet ID.
 */
const B = 'https://irisjobs.live/sheets/';
const SHEETS = {
  // Bengaluru
  '182mCYN2zibLJToZ3fDRYc-Ki0dFesZ0jD0EBHlsFzpk': { 'Bengaluru jobs by domain': B + 'bengaluru-jobs.csv' },
  // Gurgaon & Delhi
  '1pziJXeEGhX6yQL3gSaWhfBn21PP2MlZxelj7UimFAYI': { 'Gurgaon & Delhi jobs by domain': B + 'delhi-ncr-jobs.csv' },
  // Hyderabad: no longer here — its values were written in directly (hidden "data" tab layout).
  // USA (tabs from public/sheets/us/tabs.json)
  '1TZVj-_XbhVBPRf-K3PF8TkK-GLYFJt-cETfVZXqqFac': {
    'New York 1': B + 'us/new-york-1.csv', 'New York 2': B + 'us/new-york-2.csv', 'New York 3': B + 'us/new-york-3.csv',
    'New York 4': B + 'us/new-york-4.csv', 'New York 5': B + 'us/new-york-5.csv', 'New York 6': B + 'us/new-york-6.csv',
    'New York 7': B + 'us/new-york-7.csv',
    'San Francisco 1': B + 'us/san-francisco-1.csv', 'San Francisco 2': B + 'us/san-francisco-2.csv', 'San Francisco 3': B + 'us/san-francisco-3.csv',
    'San Francisco 4': B + 'us/san-francisco-4.csv', 'San Francisco 5': B + 'us/san-francisco-5.csv', 'San Francisco 6': B + 'us/san-francisco-6.csv',
    'San Francisco 7': B + 'us/san-francisco-7.csv',
    'Bay Area 1': B + 'us/bay-area-1.csv', 'Bay Area 2': B + 'us/bay-area-2.csv', 'Bay Area 3': B + 'us/bay-area-3.csv', 'Bay Area 4': B + 'us/bay-area-4.csv',
    'Los Angeles 1': B + 'us/los-angeles-1.csv', 'Los Angeles 2': B + 'us/los-angeles-2.csv', 'Los Angeles 3': B + 'us/los-angeles-3.csv', 'Los Angeles 4': B + 'us/los-angeles-4.csv',
    'Seattle 1': B + 'us/seattle-1.csv', 'Seattle 2': B + 'us/seattle-2.csv',
    'Austin 1': B + 'us/austin-1.csv', 'Austin 2': B + 'us/austin-2.csv',
    'Boston 1': B + 'us/boston-1.csv', 'Boston 2': B + 'us/boston-2.csv',
    'Chicago 1': B + 'us/chicago-1.csv', 'Chicago 2': B + 'us/chicago-2.csv',
    'Washington DC 1': B + 'us/washington-dc-1.csv', 'Washington DC 2': B + 'us/washington-dc-2.csv',
    'Dallas': B + 'us/dallas.csv', 'Denver': B + 'us/denver.csv', 'Atlanta': B + 'us/atlanta.csv',
  },
};

// Apps Script stops a run at 6 minutes; the USA sheet has 35 tabs. Work for at most
// ~4.5 minutes, remember where we stopped, and continue a minute later.
const BUDGET_MS = 270000;

function refreshJobs() {
  const started = Date.now();
  const ss = SpreadsheetApp.getActive();
  const names = Object.keys(SHEETS[ss.getId()] || {});
  const tabs = SHEETS[ss.getId()] || {};
  const props = PropertiesService.getScriptProperties();
  let i = Number(props.getProperty('next') || 0);
  if (i >= names.length) i = 0;
  for (; i < names.length; i++) {
    if (Date.now() - started > BUDGET_MS) {
      props.setProperty('next', String(i));
      ScriptApp.newTrigger('refreshJobs').timeBased().after(60 * 1000).create();
      return;
    }
    fillTab(ss, names[i], tabs[names[i]]);
  }
  props.deleteProperty('next');
  // Drop finished one-off continuation triggers (keep the 6-hourly one).
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getEventType() === ScriptApp.EventType.CLOCK && t.getUniqueId() !== props.getProperty('main')) ScriptApp.deleteTrigger(t); });
}

function fillTab(ss, name, url) {
  const sh = ss.getSheetByName(name);
  if (!sh) return;
  let rows;
  try { rows = Utilities.parseCsv(UrlFetchApp.fetch(url).getContentText('UTF-8')); }
  catch (e) { console.error(name, e); return; } // keep the previous data if the fetch fails
  // Six columns; text that looks like a formula is written as plain text.
  const data = rows.filter(r => r.join('') !== '').map(r => {
    const out = r.slice(0, 6);
    while (out.length < 6) out.push('');
    return out.map(v => (/^[=+@]/.test(v) ? "'" + v : v));
  });
  if (!data.length) return;
  const need = data.length + 10;
  if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  if (sh.getMaxColumns() < 13) sh.insertColumnsAfter(sh.getMaxColumns(), 13 - sh.getMaxColumns());
  // Clearing H:M also removes the old IMPORTDATA formula in H1.
  sh.getRange('H1:M').clearContent().setNumberFormat('@');
  sh.getRange(1, 8, data.length, 6).setValues(data);
  SpreadsheetApp.flush();
}

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  const main = ScriptApp.newTrigger('refreshJobs').timeBased().everyHours(6).create();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('main', main.getUniqueId());
  props.deleteProperty('next');
  refreshJobs();
}
