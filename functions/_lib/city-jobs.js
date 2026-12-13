/**
 * The city pages: a hub at /bangalore/ (totals, fields, companies, newest jobs) and the
 * listings behind it at /bangalore/<field>/ and /bangalore/all/. All are built from the jobs
 * table when opened, so new jobs show up on their own. To protect the shared Postgres the
 * finished page is edge-cached, the totals are cached longer, and every query filters on the
 * indexed loc_cities / loc_countries columns. Read-only.
 */
import { atsOf } from '../api/jobs.js';
import { cityArt } from './city-art.js';
import { FIELDS, fieldOf } from './city-categories.js';

const SUPABASE_URL = 'https://widujxpahzlpegzjjpqp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpZHVqeHBhaHpscGVnempqcHFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NTI2NjIsImV4cCI6MjA4NzMyODY2Mn0.OyjX0Qg4UlDPfTmCwhdK3JuE30698f6A-a01LunhDtM';
const auth = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

const PAGE = 50;
const MAX_PAGE = 100;
const CHUNK = 1000;
const SCAN_CHUNKS = 10;
export const CACHE_SECONDS = 600;
const STATS_SECONDS = 3600;
const COLUMNS = 'id,title,company_name,location,type,experience,salary_range,created_at,portal_url';

/** The database files Gurugram and Noida under "delhi". `count: false` = too big to tally. */
export const CITIES = {
  bangalore: { name: 'Bangalore', column: 'loc_cities', value: 'bangalore', search: 'bangalore' },
  hyderabad: { name: 'Hyderabad', column: 'loc_cities', value: 'hyderabad', search: 'hyderabad' },
  'delhi-ncr': { name: 'Delhi NCR', column: 'loc_cities', value: 'delhi', search: 'delhi' },
  mumbai: { name: 'Mumbai', column: 'loc_cities', value: 'mumbai', search: 'mumbai' },
  pune: { name: 'Pune', column: 'loc_cities', value: 'pune', search: 'pune' },
  usa: { name: 'the USA', column: 'loc_countries', value: '"United States"', search: 'united states', count: false },
};

export function pageNumber(requestUrl) {
  const n = Math.floor(Number(new URL(requestUrl).searchParams.get('page')));
  return Math.min(MAX_PAGE, Math.max(1, n || 1));
}

function openJobs(slug, params) {
  const city = CITIES[slug];
  return new URLSearchParams({ [city.column]: `cs.{${city.value}}`, or: '(status.is.null,status.neq.closed)', ...params });
}

/** A slice of the city's open jobs, newest first. */
export function jobsUrl(slug, offset = 0, limit = PAGE + 1) {
  const q = openJobs(slug, { select: COLUMNS, order: 'created_at.desc', limit: String(limit), offset: String(offset) });
  return `${SUPABASE_URL}/rest/v1/jobs?${q}`;
}

/**
 * The rows for one listing page, plus one to know whether there is a next page. A field page
 * reads the newest jobs in chunks and sorts them here: asking the database to match titles
 * timed out on the USA.
 */
export async function listRows(slug, field, page, load) {
  const skip = (page - 1) * PAGE;
  if (field === 'all') return load(jobsUrl(slug, skip));
  const found = [];
  for (let n = 0; n < SCAN_CHUNKS && found.length <= skip + PAGE; n++) {
    let rows;
    try { rows = await load(jobsUrl(slug, n * CHUNK, CHUNK)); } catch (e) { if (!found.length) throw e; break; }
    found.push(...rows.filter(r => fieldOf(r.title ?? '') === field));
    if (rows.length < CHUNK) break;
  }
  return found.slice(skip, skip + PAGE + 1);
}

/** Totals for the hub, from every open job's title, company and date. */
export function tally(rows, now = Date.now()) {
  const fields = {};
  const companies = new Map();
  let recent = 0;
  for (const r of rows) {
    const field = fieldOf(r.title ?? '');
    fields[field] = (fields[field] ?? 0) + 1;
    const name = (r.company_name ?? '').trim();
    if (name) companies.set(name, (companies.get(name) ?? 0) + 1);
    if (Date.parse(r.created_at) > now - 3 * 864e5) recent++;
  }
  const top = [...companies].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12).map(([name, jobs]) => ({ name, jobs }));
  return { jobs: rows.length, companies: companies.size, recent, fields, top };
}

async function get(url, extra = {}) {
  const res = await fetch(url, { headers: { ...auth, ...extra }, signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`jobs ${res.status}`);
  return res;
}

/** Exact totals for an Indian city; for the USA only the database's quick estimate. */
async function loadStats(slug) {
  if (CITIES[slug].count === false) {
    const q = openJobs(slug, { select: 'id', limit: '1' });
    const res = await get(`${SUPABASE_URL}/rest/v1/jobs?${q}`, { Prefer: 'count=planned' });
    const total = Number(res.headers.get('content-range')?.split('/')[1]);
    return total > 0 ? { approx: Math.floor(total / 1000) * 1000 } : null;
  }
  const rows = [];
  for (let offset = 0; offset < 30_000; offset += 1000) {
    const q = openJobs(slug, { select: 'title,company_name,created_at', order: 'id', limit: '1000', offset: String(offset) });
    const part = await (await get(`${SUPABASE_URL}/rest/v1/jobs?${q}`)).json();
    rows.push(...part);
    if (part.length < 1000) break;
  }
  return tally(rows);
}

export const previewImage = slug => `https://irisjobs.live/media/city/${slug}.jpg?v=2`;

/** Newest jobs, at most one per company, so one employer cannot fill the hub. */
export function oneEach(rows, max) {
  const seen = new Set();
  return rows.filter(r => !seen.has(r.company_name) && seen.add(r.company_name)).slice(0, max);
}

const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = n => n.toLocaleString('en-US');
const listPath = (slug, field, page = 1) => `/${slug}/${field}/${page > 1 ? `?page=${page}` : ''}`;
const searchPath = (q, loc) => `/jobs/?${new URLSearchParams({ ...(q ? { q } : {}), loc })}`;

function jobItem(r) {
  const title = (r.title || '').trim() || 'Open role';
  const company = (r.company_name || '').trim() || 'Company';
  const salary = r.salary_range && !/competitive|undisclosed/i.test(r.salary_range) ? r.salary_range : null;
  const experience = r.experience && r.experience !== 'null' ? r.experience : null;
  const tags = [r.location, r.type, experience, salary, atsOf(r.portal_url)].filter(Boolean);
  return `<li><a class="card job" href="/job/${encodeURIComponent(r.id)}">
<span class="co"><i>${esc(company[0].toUpperCase())}</i>${esc(company)}</span><h3>${esc(title)}</h3>
<span class="tags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</span>
<span class="go">View and apply →</span></a></li>`;
}

const STYLE = `
:root{--bg:#f8f5ef;--surface:#fffdf9;--ink:#23201b;--ink-2:#4e4a41;--muted:#797366;--line:#e8e2d7;--line-2:#d8d1c4;--accent:#5536c4;--serif:'EB Garamond',Georgia,serif;--sans:'DM Sans',system-ui,sans-serif}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:var(--sans);color:var(--ink);line-height:1.5;background:linear-gradient(#ece7fb,var(--bg) 620px) var(--bg) no-repeat}
a{color:inherit;text-decoration:none}
.wrap{max-width:1180px;margin:0 auto;padding:0 20px}
.nav{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:16px}
.brand{display:flex;align-items:center;gap:9px;font-family:var(--serif);font-size:1.6rem}
.brand img{border-radius:8px}
.pill{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:8px 22px;border:0;border-radius:999px;background:var(--ink);color:#fffdf9;font:600 .95rem var(--sans);text-align:center;cursor:pointer}
.pill:hover{background:var(--accent)}
.hero{display:grid;gap:28px;align-items:center;padding-top:56px;padding-bottom:24px}
h1{font-family:var(--serif);font-weight:500;font-size:clamp(3rem,8vw,5.6rem);line-height:.98;letter-spacing:-.025em}
h2{font-family:var(--serif);font-weight:500;font-size:clamp(1.8rem,4vw,2.5rem);line-height:1.1;margin:56px 0 18px}
.lede{margin-top:18px;font-size:1.15rem;color:var(--ink-2);max-width:52ch}
.lede b{color:var(--ink)}
.search{display:flex;gap:8px;margin-top:26px;padding:6px;max-width:520px;border-radius:999px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line-2),0 12px 30px rgba(58,48,30,.08)}
.search input{flex:1;min-width:0;border:0;outline:0;background:none;padding:0 16px;font:1rem var(--sans);color:var(--ink)}
.search:focus-within{box-shadow:inset 0 0 0 1.5px var(--accent)}
.art{width:100%;height:auto}
.art rect,.art path,.art line,.art circle{fill:none;stroke:var(--ink);stroke-width:1.4;vector-effect:non-scaling-stroke}
.art .thin{stroke-width:.7}
.art .measure line{stroke:var(--accent)}
.art text{font:10px var(--sans);letter-spacing:.08em;fill:var(--muted)}
ul{list-style:none}
li{display:flex;min-width:0}
.grid{display:grid;gap:14px}
.fields{grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr))}
.jobs{grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))}
.card{display:flex;flex-direction:column;gap:8px;width:100%;padding:20px;border-radius:22px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);transition:box-shadow .15s,transform .15s}
.card:hover{box-shadow:inset 0 0 0 1.5px var(--accent),0 14px 30px rgba(85,54,196,.12);transform:translateY(-2px)}
.field b{font-size:1.08rem}
.field strong{font-family:var(--serif);font-weight:500;font-size:2rem;line-height:1;color:var(--accent)}
.field span{font-size:.86rem;color:var(--muted)}
.all{display:inline-block;margin-top:22px;font-weight:600;color:var(--accent);border-bottom:2px solid currentColor}
.chips{display:flex;flex-wrap:wrap;gap:10px}
.chips a{display:flex;gap:8px;align-items:center;padding:9px 16px;border-radius:999px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);font-weight:500}
.chips a:hover,.chips a[aria-current]{box-shadow:inset 0 0 0 1.5px var(--accent)}
.chips small{color:var(--muted);font-weight:400}
.co{display:flex;align-items:center;gap:9px;font-weight:600;font-size:.9rem;overflow-wrap:anywhere}
.co i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#ece7fb;color:var(--accent);font-style:normal}
h3{font-family:var(--serif);font-weight:500;font-size:1.4rem;line-height:1.2;overflow-wrap:anywhere}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.tags span{padding:2px 10px;border-radius:999px;background:var(--bg);font-size:.78rem;color:var(--ink-2)}
.go{margin-top:auto;padding-top:8px;font-size:.86rem;font-weight:600;color:var(--accent)}
.cta{margin-top:64px;padding:40px 28px;border-radius:30px;background:var(--ink);color:#fffdf9;text-align:center}
.cta h2{margin:0}
.cta p{max-width:52ch;margin:12px auto 22px;color:#d8d2c6}
.cta .pill{background:#fffdf9;color:var(--ink)}
.crumb{display:inline-block;margin:36px 0 12px;font-weight:600;color:var(--accent)}
.pager{display:flex;justify-content:center;gap:12px;margin-top:32px}
.empty{color:var(--muted)}
footer{margin-top:64px;padding:24px 20px 32px;border-top:1px solid var(--line);text-align:center;font-size:.85rem;color:var(--muted)}
footer a{display:inline-block;margin:2px 8px;color:var(--ink-2)}
footer p{margin-bottom:10px}
@media(min-width:900px){.hero{grid-template-columns:1.05fr .95fr}}
@media(max-width:560px){.nav .pill{font-size:.82rem;min-height:40px;padding:6px 14px}.brand span{display:none}}
@media(prefers-reduced-motion:reduce){.card{transition:none}}`;

const APPLY = '<a class="pill" href="/app/sign-up">Get an AI to apply for you</a>';

function shell(canonicalPath, title, description, body, image) {
  const canonical = `https://irisjobs.live${canonicalPath}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#ece7fb">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="index, follow">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="Iris">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/favicon-48.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=EB+Garamond:wght@400;500&display=swap" rel="stylesheet">
<style>${STYLE}</style>
</head>
<body>
<nav class="wrap nav" aria-label="Main"><a class="brand" href="/"><img src="/logo.webp" alt="Iris logo" width="32" height="32"><span>Iris</span></a>${APPLY}</nav>
<main class="wrap">
${body}
<section class="cta"><h2>Stop filling in the same form</h2><p>Swipe right on a job and Iris fills in and submits the application with your resume.</p>${APPLY}</section>
</main>
<footer><p>${Object.entries(CITIES).map(([k, c]) => `<a href="/${k}/">Jobs in ${esc(c.name)}</a>`).join('')}</p><a href="/jobs/">Search all jobs</a><a href="/job-lists/">Free job lists</a><a href="/blog/">Blog</a><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a></footer>
</body>
</html>`;
}

const summary = (name, stats) => {
  if (stats?.jobs !== undefined) {
    return `<b>${num(stats.jobs)} open jobs</b> at ${num(stats.companies)} companies, straight from their career pages.`
      + (stats.recent ? ` <b>${num(stats.recent)}</b> were added in the last three days.` : '');
  }
  if (stats?.approx) return `<b>Over ${num(stats.approx)} open jobs</b> in ${esc(name)}, straight from company career pages.`;
  return `Open jobs in ${esc(name)}, straight from company career pages.`;
};

export function renderHub(slug, stats, latest) {
  const city = CITIES[slug];
  const total = stats?.jobs ? `${num(stats.jobs)} ` : '';
  const tiles = Object.entries(FIELDS).map(([key, f]) => {
    const count = stats?.fields ? stats.fields[key] ?? 0 : null;
    return `<li><a class="card field" href="${listPath(slug, key)}"><b>${esc(f.name)}</b>${count === null ? '' : `<strong>${num(count)}</strong>`}<span>${esc(f.roles)}</span></a></li>`;
  }).join('\n');
  const top = stats?.top?.length
    ? `<h2>Companies hiring in ${esc(city.name)}</h2><div class="chips">${stats.top.map(c =>
      `<a href="${esc(searchPath(c.name.toLowerCase(), city.search))}">${esc(c.name)}<small>${num(c.jobs)}</small></a>`).join('')}</div>`
    : '';
  const body = `<section class="hero"><div>
<h1>Jobs in ${esc(city.name)}</h1>
<p class="lede">${summary(city.name, stats)}</p>
<form class="search" action="/jobs/" method="get"><input name="q" maxlength="60" placeholder="Role or company" aria-label="Role or company"><input type="hidden" name="loc" value="${city.search}"><button class="pill">Search</button></form>
</div>${cityArt(slug)}</section>
<h2>What do you work in?</h2>
<ul class="grid fields">${tiles}</ul>
<a class="all" href="${listPath(slug, 'all')}">Browse all ${total}jobs in ${esc(city.name)}</a>
${top}
<h2>Just added</h2>
${latest.length ? `<ul class="grid jobs">${latest.map(jobItem).join('\n')}</ul>` : '<p class="empty">No open jobs here right now.</p>'}`;
  const description = `${total ? `${total}open jobs` : 'Open jobs'} in ${city.name} from company career pages, sorted by field. Pick one and let Iris apply for you.`;
  return shell(`/${slug}/`, `Jobs in ${city.name} | Iris`, description, body, previewImage(slug));
}

export function renderList(slug, field, rows, page) {
  const city = CITIES[slug];
  const jobs = rows.slice(0, PAGE);
  const hasNext = rows.length > PAGE && page < MAX_PAGE;
  const label = field === 'all' ? 'All' : FIELDS[field].name;
  const heading = field === 'all' ? `All jobs in ${city.name}` : `${label} jobs in ${city.name}`;
  const tabs = [['all', 'All'], ...Object.entries(FIELDS).map(([k, f]) => [k, f.name])]
    .map(([k, name]) => `<a href="${listPath(slug, k)}"${k === field ? ' aria-current="page"' : ''}>${esc(name)}</a>`).join('');
  const body = `<a class="crumb" href="/${slug}/">← Jobs in ${esc(city.name)}</a>
<h1>${esc(heading)}</h1>
<div class="chips" style="margin:22px 0 28px">${tabs}</div>
${jobs.length ? `<ul class="grid jobs">${jobs.map(jobItem).join('\n')}</ul>` : '<p class="empty">No open jobs here right now.</p>'}
<div class="pager">${page > 1 ? `<a class="pill" href="${listPath(slug, field, page - 1)}">Newer jobs</a>` : ''}${hasNext ? `<a class="pill" href="${listPath(slug, field, page + 1)}">Older jobs</a>` : ''}</div>`;
  const paged = page > 1 ? `, page ${page}` : '';
  return shell(listPath(slug, field, page), `${heading}${paged} | Iris`, `${heading}, newest first, from company career pages. Pick one and let Iris apply for you.`, body, previewImage(slug));
}

const respond = (body, status, cacheControl, type = 'text/html; charset=utf-8') => new Response(body, {
  status, headers: { 'Content-Type': type, 'Cache-Control': cacheControl },
});

/** Returns the edge-cached response for `path`, or builds and caches it. */
async function cached(path, ttl, waitUntil, build, type) {
  const key = new Request(`https://irisjobs.live${path}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const hit = await cache?.match(key);
  if (hit) return hit;
  const response = respond(await build(), 200, `public, max-age=60, s-maxage=${ttl}`, type);
  if (cache) waitUntil(cache.put(key, response.clone()));
  return response;
}

const busy = e => {
  console.error('city page failed', e);
  return respond('<p>Jobs are busy right now. Please refresh in a minute.</p>', 503, 'no-store');
};

export const cityHub = slug => async ({ waitUntil }) => {
  try {
    return await cached(`/${slug}/?v=6`, CACHE_SECONDS, waitUntil, async () => {
      const [stats, latest] = await Promise.all([
        cached(`/__stats/${slug}`, STATS_SECONDS, waitUntil, async () => JSON.stringify(await loadStats(slug)), 'application/json')
          .then(r => r.json()).catch(e => (console.error('city totals failed', slug, e), null)),
        get(jobsUrl(slug, 0, 500)).then(r => r.json()),
      ]);
      return renderHub(slug, stats, oneEach(latest, 9));
    });
  } catch (e) { return busy(e); }
};

export const cityList = slug => async ({ request, params, waitUntil }) => {
  const field = String(params.field);
  if (field !== 'all' && !Object.hasOwn(FIELDS, field)) return respond('<p>Page not found. <a href="/jobs/">Search all jobs</a></p>', 404, 'public, max-age=600');
  const page = pageNumber(request.url);
  try {
    return await cached(listPath(slug, field, page), CACHE_SECONDS, waitUntil,
      async () => renderList(slug, field, await listRows(slug, field, page, async url => (await get(url)).json()), page));
  } catch (e) { return busy(e); }
};
