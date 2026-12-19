/**
 * Audience landing pages (/opt, /h1b): the home page as it is, with only the hero headline, sub-text
 * and two live-strip labels changed, plus its own link preview. Built on the live home page so
 * everything else stays in sync with it.
 */
import { withPreview } from './preview-page.js';

export const VARIANTS = {
  opt: {
    headline: 'Your OPT clock is ticking. <em>Apply to everything.</em>',
    bio: 'Swipe right on jobs from 18,000+ visa-sponsoring companies and Iris applies in seconds, so every week of your OPT goes to interviews, not forms.',
    title: 'Your OPT clock is ticking. Apply to everything | Iris',
    description: 'Swipe right on jobs from 18,000+ visa-sponsoring companies and Iris applies in seconds, so every week of your OPT goes to interviews, not forms.',
    image: '/media/us/opt.jpg?v=1',
  },
  h1b: {
    headline: 'Your H-1B sponsor is hiring right now. <em>Be the first to apply.</em>',
    bio: '2 million+ jobs from 18,000+ companies that sponsor visas. Swipe right and Iris applies in seconds.',
    title: 'Your H-1B sponsor is hiring right now | Iris',
    description: '2 million+ jobs from 18,000+ companies that sponsor visas. Swipe right and Iris applies in seconds.',
    image: '/media/us/h1b.jpg?v=1',
  },
};

const COMPANIES_TILE = '<div class="lc-num" data-base="14500">14,500</div><div class="lc-lbl">partner companies</div>';

/** The home page's HTML with the hero copy of one audience. Unknown markup is left alone. */
export function heroCopy(html, v) {
  return html
    .replace(/(<h1 class="headline" id="page-title">)[\s\S]*?(<\/h1>)/, (_, a, b) => a + v.headline + b)
    .replace(/(<p class="sub" id="page-bio">)[\s\S]*?(<\/p>)/, (_, a, b) => a + v.bio + b)
    // A fixed number: the live counters add one a minute, which would not be a company count.
    .replace(COMPANIES_TILE, '<div class="lc-num">18,000+</div><div class="lc-lbl">sponsoring companies</div>')
    .replace('<div class="lc-lbl">open jobs</div>', '<div class="lc-lbl">jobs open to sponsorship</div>');
}

export const landing = key => async ({ request, env }) => {
  const page = await env.ASSETS.fetch(new Request(new URL('/', request.url), { headers: request.headers }));
  try {
    const v = VARIANTS[key];
    const origin = new URL(request.url).origin;
    const html = heroCopy(await page.text(), v);
    const res = new Response(html, { status: page.status, headers: page.headers });
    res.headers.delete('content-length');
    return withPreview(res, { title: v.title, description: v.description, image: origin + v.image }, request.url);
  } catch (e) {
    console.error('landing variant failed', key, e);
    return env.ASSETS.fetch(new Request(new URL('/', request.url), { headers: request.headers }));
  }
};
