/**
 * The city job pages (/bangalore/, /pune/, /usa/…). Each is built from the jobs table when
 * someone opens it, so new jobs show up on their own. To protect the shared Postgres the
 * finished page is edge-cached for CACHE_SECONDS, and each build is one indexed query
 * (the loc_cities / loc_countries columns) with no COUNT.
 */
import { atsOf } from '../api/jobs.js';

const SUPABASE_URL = 'https://widujxpahzlpegzjjpqp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpZHVqeHBhaHpscGVnempqcHFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NTI2NjIsImV4cCI6MjA4NzMyODY2Mn0.OyjX0Qg4UlDPfTmCwhdK3JuE30698f6A-a01LunhDtM';

const PAGE = 50;
const MAX_PAGE = 20;
export const CACHE_SECONDS = 600;
const COLUMNS = 'id,title,company_name,location,type,experience,salary_range,created_at,portal_url';

/** The database files Gurugram and Noida under "delhi". */
export const CITIES = {
  bangalore: { name: 'Bangalore', column: 'loc_cities', value: 'bangalore' },
  hyderabad: { name: 'Hyderabad', column: 'loc_cities', value: 'hyderabad' },
  'delhi-ncr': { name: 'Delhi NCR & Gurgaon', column: 'loc_cities', value: 'delhi' },
  mumbai: { name: 'Mumbai', column: 'loc_cities', value: 'mumbai' },
  pune: { name: 'Pune', column: 'loc_cities', value: 'pune' },
  usa: { name: 'the USA', column: 'loc_countries', value: '"United States"' },
};

export function pageNumber(requestUrl) {
  const n = Math.floor(Number(new URL(requestUrl).searchParams.get('page')));
  return Math.min(MAX_PAGE, Math.max(1, n || 1));
}

export function jobsUrl(slug, page) {
  const city = CITIES[slug];
  const q = new URLSearchParams({
    select: COLUMNS,
    [city.column]: `cs.{${city.value}}`,
    or: '(status.is.null,status.neq.closed)',
    order: 'created_at.desc',
    limit: String(PAGE + 1),
    offset: String((page - 1) * PAGE),
  });
  return `${SUPABASE_URL}/rest/v1/jobs?${q}`;
}

const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const path = (slug, page) => (page > 1 ? `/${slug}/?page=${page}` : `/${slug}/`);

function jobItem(r) {
  const title = (r.title || '').trim() || 'Open role';
  const company = (r.company_name || '').trim() || 'Company';
  const salary = r.salary_range && !/competitive|undisclosed/i.test(r.salary_range) ? r.salary_range : null;
  const experience = r.experience && r.experience !== 'null' ? r.experience : null;
  const tags = [r.location, r.type, experience, salary, atsOf(r.portal_url)].filter(Boolean);
  const added = r.created_at ? `Added ${DATE.format(new Date(r.created_at))}` : '';
  return `<li><a class="job" href="/job/${encodeURIComponent(r.id)}">
<span class="co">${esc(company)}</span><h2>${esc(title)}</h2>
<span class="tags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</span>
<span class="when">${esc(added)}</span></a></li>`;
}

export function renderPage(slug, rows, page) {
  const { name } = CITIES[slug];
  const jobs = rows.slice(0, PAGE);
  const hasNext = rows.length > PAGE && page < MAX_PAGE;
  const canonical = `https://irisjobs.live${path(slug, page)}`;
  const title = `Jobs in ${name}${page > 1 ? `, page ${page}` : ''} | Iris`;
  const description = `The newest open roles in ${name}, straight from company career pages. Pick one and let Iris apply for you.`;
  const others = Object.entries(CITIES)
    .map(([s, c]) => `<a href="/${s}/"${s === slug ? ' aria-current="page"' : ''}>${esc(c.name.replace(/^the /, ''))}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#f8f5ef">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="index, follow">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="Iris">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="https://irisjobs.live/media/iris-og.jpg?v=6">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/favicon-48.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=EB+Garamond:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--bg:#f8f5ef;--surface:#fffdf9;--ink:#23201b;--ink-2:#4e4a41;--muted:#797366;--line:#e8e2d7;--accent:#5536c4;--serif:'EB Garamond',Georgia,serif;--sans:'DM Sans',system-ui,sans-serif}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:var(--sans);color:var(--ink);background:var(--bg);line-height:1.5}
a{color:inherit;text-decoration:none}
.nav{display:flex;align-items:center;justify-content:space-between;max-width:1180px;margin:12px auto 0;padding:8px 20px}
.brand{display:flex;align-items:center;gap:9px;font-family:var(--serif);font-size:1.5rem}
.brand img{border-radius:8px}
.pill{display:inline-flex;align-items:center;height:42px;padding:0 18px;border-radius:999px;background:var(--ink);color:#fffdf9;font-weight:500}
main{max-width:1180px;margin:0 auto;padding:40px 20px 64px}
h1{font-family:var(--serif);font-weight:500;font-size:clamp(2.4rem,7vw,4.4rem);line-height:1.05;text-align:center}
.lede{max-width:56ch;margin:14px auto 0;text-align:center;color:var(--ink-2)}
.cities{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:24px 0 32px}
.cities a{padding:6px 14px;border-radius:999px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);font-size:.9rem;color:var(--ink-2)}
.cities a[aria-current]{background:var(--ink);color:#fffdf9}
ul{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:16px}
li{display:flex;min-width:0}
.job{display:flex;flex-direction:column;gap:8px;width:100%;padding:18px;border-radius:20px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line)}
.job:hover{box-shadow:inset 0 0 0 1.5px var(--accent)}
.co{font-weight:600;font-size:.88rem;color:var(--accent);overflow-wrap:anywhere}
h2{font-family:var(--serif);font-weight:500;font-size:1.35rem;line-height:1.2;overflow-wrap:anywhere}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.tags span{padding:2px 10px;border-radius:999px;background:var(--bg);font-size:.78rem;color:var(--ink-2)}
.when{margin-top:auto;font-size:.76rem;color:var(--muted)}
.pager{display:flex;justify-content:center;gap:12px;margin-top:32px}
.empty{text-align:center;color:var(--muted)}
footer{padding:24px 20px 32px;border-top:1px solid var(--line);text-align:center;font-size:.85rem;color:var(--muted)}
footer a{margin:0 8px;color:var(--ink-2)}
</style>
</head>
<body>
<nav class="nav" aria-label="Main">
<a class="brand" href="/"><img src="/logo.webp" alt="Iris logo" width="30" height="30"><span>Iris</span></a>
<a class="pill" href="/app/sign-up">Get started</a>
</nav>
<main>
<h1>Jobs in ${esc(name)}</h1>
<p class="lede">${esc(description)}</p>
<div class="cities">${others}</div>
${jobs.length ? `<ul>${jobs.map(jobItem).join('\n')}</ul>` : '<p class="empty">No open jobs here right now.</p>'}
<div class="pager">${page > 1 ? `<a class="pill" href="${path(slug, page - 1)}">Newer jobs</a>` : ''}${hasNext ? `<a class="pill" href="${path(slug, page + 1)}">Older jobs</a>` : ''}</div>
</main>
<footer><a href="/jobs/">Search all jobs</a><a href="/job-lists/">Free job lists</a><a href="/blog/">Blog</a><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a></footer>
</body>
</html>`;
}

const respond = (body, status, cacheControl) => new Response(body, {
  status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cacheControl },
});

/** The request handler for one city. */
export const cityPage = slug => async ({ request, waitUntil }) => {
  const page = pageNumber(request.url);
  const key = new Request(`https://irisjobs.live${path(slug, page)}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const hit = await cache?.match(key);
  if (hit) return hit;
  try {
    const res = await fetch(jobsUrl(slug, page), {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`jobs ${res.status}`);
    const response = respond(renderPage(slug, await res.json(), page), 200, `public, max-age=60, s-maxage=${CACHE_SECONDS}`);
    if (cache) waitUntil(cache.put(key, response.clone()));
    return response;
  } catch (e) {
    console.error('city page failed', slug, e);
    return respond('<p>Jobs are busy right now. Please refresh in a minute.</p>', 503, 'no-store');
  }
};
