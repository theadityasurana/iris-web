#!/usr/bin/env python3
"""Keeps hand-edited static pages in step with the shared parts:

- every public/**/index.html (outside /app) gets the current footer from site_parts.FOOTER
  and the current site.css version;
- the landing page gets the testimonials wall from testimonials.py, between
  <!-- testimonials:start --> and <!-- testimonials:end -->.

    python3 scripts/sync-site.py
"""
import html, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from site_parts import FOOTER, HEAD_ASSETS
from testimonials import TESTIMONIALS

PUB = Path(__file__).resolve().parent.parent / "public"
e = html.escape

X_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>'
DM_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>'
PLAY_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M4 2.5v19l10.5-9.5zM15.6 13.1l2.6 2.3-11 6.2zM15.6 10.9 7.2 2.4l11 6.2zM19.4 9.4 16.8 12l2.6 2.6 2.4-1.4c.9-.5.9-1.9 0-2.4z"/></svg>'


def card(t):
    if t["kind"] == "dm":
        return f'<figure class="tm-card"><div class="tm-dm"><p>{e(t["text"])}</p></div></figure><figcaption class="tm-src">{DM_ICON}Direct message · name hidden</figcaption>'
    initial = e(t["name"][0])
    stars = f'<div class="tm-stars" aria-label="{t["stars"]} out of 5 stars">{"★" * t["stars"]}</div>' if t.get("stars") else ""
    icon, label = (PLAY_ICON, t["source"]) if t["kind"] == "review" else (X_ICON, "Posted on X")
    link = f'<a href="{e(t["url"])}" target="_blank" rel="noopener">View ↗</a>' if t.get("url") else ""
    return (f'<figure class="tm-card"><header><span class="tm-av">{initial}</span><b>{e(t["name"])}</b></header>{stars}'
            f'<p>{e(t["text"])}</p></figure><figcaption class="tm-src">{icon}{e(label)}{link}</figcaption>')


SHOT_ALTS = ['Started swiping on jobs on Iris last week and somehow ended up with 3 interview calls already. Not even kidding. Why was I manually applying to jobs all this time', "I've probably applied to more jobs in the last 2 days using Iris than I did in the entire previous month. The fact that I can just swipe and let AI handle applications is crazy.", "Okay, Iris is genuinely one of the most useful apps I've discovered recently. Upload your resume, swipe on jobs, and let it handle the applications. That's literally it.", "If you're job hunting right now, please give Iris a shot. The amount of time it saves you from manually filling out applications is insane.", 'Found Iris randomly and decided to give it a try. Been applying to hundreds of jobs without spending hours opening individual career pages. Absolutely love this.', "If you're an international student on OPT, you NEED to check out Iris. The OPT clock is ticking and manually applying to jobs all day isn't sustainable. Anything that helps you apply faster is a blessing.", 'For everyone graduating in the US and currently looking for jobs: stop spending 5 hours manually applying every day. There are tools like Iris that can automate a huge part of the process.', 'One thing I hate about job hunting in the US is how repetitive the entire application process is. Same resume. Same questions. Same information. Iris takes away so much of that friction.', 'Iris is literally Tinder for jobs. Swipe right. Apply. Move on. Why did nobody think of this earlier?', "Started using Iris and got 3 interview invitations in my first week. Might genuinely be one of the best tools I've used during my job search.", 'I used to spend hours applying to 10-15 jobs. Now I can get through hundreds of relevant opportunities much faster. This is such a massive improvement.', "The best part about Iris is that I don't have to sit in front of my laptop all day applying to jobs. I can focus on interview preparation while it handles the repetitive stuff.", "Finally, a product that understands that job seekers don't need another platform showing them jobs. They need help actually applying to them."]
SHOT_COLS = [[1, 4, 7, 11, 13], [2, 5, 8, 10], [3, 6, 9, 12]]


def shots():
    cols = "".join('<div class="tm-col">' + "".join(
        f'<img class="tm-shot" src="/media/love/shots/{n:02d}.webp" alt="{e(SHOT_ALTS[n - 1])}" width="760" loading="lazy" decoding="async">' for n in col) + '</div>' for col in SHOT_COLS)
    return f'<div class="tm-shots" role="group" aria-label="Posts and messages from people using Iris">{cols}</div>'


def wall():
    items = "".join(f'<div class="tm-item">{card(t)}</div>' for t in TESTIMONIALS)
    return f"""<!-- testimonials:start -->
      <section class="sec wrap tm" id="love" aria-label="What people say about Iris">
        <div class="sec-head"><div class="overline">Wall of love</div><h2 class="title">Don’t take <em>our</em> word for it.</h2></div>
        {shots()}
        <div class="tm-wall">{items}<div class="tm-item"><figure class="tm-card tm-invite"><b>Landed an interview with Iris?</b><p>Post about it and tag @irisjobslive, and you’ll show up here.</p><a class="pill" href="https://x.com/intent/tweet?text=I%27m%20using%20%40irisjobslive%20to%20apply%20to%20jobs.%20Swipe%20right%2C%20AI%20applies.%20https%3A%2F%2Firisjobs.live" target="_blank" rel="noopener">Share on X</a></figure></div></div>
        <p class="tm-more"><a href="/love/">See the whole wall →</a></p>
      </section>
      <!-- testimonials:end -->"""


TM_CSS = """
    /* testimonials:css */
    #love { scroll-margin-top: 84px; }
    .tm-shots { display: flex; justify-content: center; gap: 22px; margin: 40px auto 18px; max-width: 1080px; text-align: left; }
    .tm-col { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 22px; }
    .tm-col:nth-child(2) { margin-top: 64px; }
    .tm-col:nth-child(3) { margin-top: 26px; }
    .tm-shot { display: block; width: 100%; height: auto; border-radius: 14px; box-shadow: 0 16px 36px rgba(20,16,10,.16), 0 0 0 1px rgba(20,16,10,.06); transition: transform .3s; }
    .tm-col:nth-child(1) .tm-shot:nth-child(odd), .tm-col:nth-child(3) .tm-shot:nth-child(even) { transform: rotate(-1.4deg); }
    .tm-col:nth-child(2) .tm-shot:nth-child(odd), .tm-col:nth-child(1) .tm-shot:nth-child(even), .tm-col:nth-child(3) .tm-shot:nth-child(odd) { transform: rotate(1.1deg); }
    .tm-shot:hover { transform: rotate(0) scale(1.03) !important; }
    @media (max-width: 760px) {
      .tm-shots { display: block; margin-top: 28px; }
      .tm-col { display: contents; }
      .tm-shot { width: 88%; margin-bottom: 16px; }
      .tm-shot:nth-of-type(odd) { margin-left: 0; margin-right: auto; transform: rotate(-1.2deg); }
      .tm-shot:nth-of-type(even) { margin-left: auto; margin-right: 0; transform: rotate(1.2deg); }
      .tm-col:nth-child(n) .tm-shot { margin-top: 0; }
    }
    .tm-wall { columns: 3 280px; column-gap: 22px; margin-top: 36px; text-align: left; }
    .tm-item { break-inside: avoid; margin-bottom: 22px; }
    .tm-card { margin: 0; padding: 20px 22px; border-radius: 20px; background: #0c0c0e; color: #f4f2ee; box-shadow: 0 18px 40px rgba(20,16,10,.16); }
    .tm-card header { display: flex; align-items: center; gap: 10px; }
    .tm-av { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; background: linear-gradient(135deg, #7c54ff, #5536c4); font-family: var(--serif); font-size: 1.15rem; color: #fff; }
    .tm-card header b { font-weight: 600; }
    .tm-card p { margin-top: 12px; font-size: 1.06rem; line-height: 1.42; }
    .tm-stars { margin-top: 12px; color: #f0b429; letter-spacing: 2px; }
    .tm-dm { padding: 4px 0; }
    .tm-dm p { margin: 0; display: inline-block; padding: 12px 16px; border-radius: 18px; background: #2a2a2e; }
    .tm-src { display: flex; align-items: center; gap: 7px; padding: 10px 6px 0; font-size: .84rem; color: var(--muted); }
    .tm-src a { margin-left: auto; color: var(--ink-2); text-decoration: none; }
    .tm-invite { background: transparent; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--line-2); text-align: center; }
    .tm-invite b { font-family: var(--serif); font-weight: 500; font-size: 1.5rem; }
    .tm-invite p { color: var(--ink-2); font-size: .96rem; }
    .tm-invite .pill { margin-top: 14px; }
    .tm-more { margin-top: 8px; text-align: center; }
    .tm-more a { color: var(--accent); font-weight: 500; text-decoration: none; }
"""

FOOTER_RE = re.compile(r'<footer class="sf">.*?</footer>', re.S)
CSS_RE = re.compile(r'<link rel="stylesheet" href="/media/site\.css\?v=\d+">')

n = 0
for f in PUB.rglob("index.html"):
    if "app" in f.relative_to(PUB).parts[:1]:
        continue
    s = f.read_text()
    new = FOOTER_RE.sub(lambda _: FOOTER, s)
    new = CSS_RE.sub(HEAD_ASSETS, new)
    if f == PUB / "index.html":
        block = re.compile(r"<!-- testimonials:start -->.*?<!-- testimonials:end -->", re.S)
        if block.search(new):
            new = block.sub(lambda _: wall(), new)
        else:  # first run: place the wall just before pricing
            anchor = '<section class="sec wrap" id="pricing">'
            assert new.count(anchor) == 1
            new = new.replace(anchor, wall() + "\n\n      " + anchor)
        if "/* testimonials:css */" not in new:
            new = new.replace("  </style>", TM_CSS + "  </style>", 1)
    if new != s:
        f.write_text(new)
        n += 1
print(f"synced {n} pages")
