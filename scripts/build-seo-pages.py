#!/usr/bin/env python3
"""Writes the comparison pages linked from the footer:

    /alternatives/<slug>/   "Best <X> alternative" pages
    /alternatives/          index
    /best/<slug>/           "Best <category>" lists
    /best/                  index
    /compare/               Iris vs everything, one table

Copy lives in seo_data.py.  python3 scripts/build-seo-pages.py
"""
import html, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from page_shell import page, SITE
from phone_mock import PHONE_CSS, phone
from seo_data import ALTERNATIVES, BEST, FEATURES, HOOKS, IRIS, IRIS_ITEM, IRIS_WINS, PHONE_JOBS

e = html.escape
YEAR = "2026"
BLOG = Path(__file__).resolve().parent.parent / "content" / "blog"
SIGNUP = "https://irisjobs.live/app/sign-up"

CSS = PHONE_CSS + """
.sx { padding-top: 56px; padding-bottom: 40px; }
.crumbs { display: flex; flex-wrap: wrap; gap: 6px; font-size: .84rem; color: var(--muted); }
.crumbs a { text-decoration: none; } .crumbs a:hover { color: var(--ink); text-decoration: underline; }
.sx h1 { margin-top: 16px; font-family: var(--serif); font-weight: 500; font-size: clamp(2.4rem, 6vw, 4.2rem); line-height: 1.04; letter-spacing: -.02em; max-width: 15em; }
.sx .lede { margin-top: 18px; max-width: 40em; font-size: 1.15rem; color: var(--ink-2); }
.sx .ctas { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 26px; }
.tldr { margin-top: 36px; padding: 22px 24px; border-radius: 20px; background: #efeafc; box-shadow: inset 0 0 0 1px #ddd3f7; max-width: 52em; }
.tldr b { display: block; font-family: var(--mono); font-size: .7rem; letter-spacing: .14em; text-transform: uppercase; color: var(--accent); margin-bottom: 6px; }
.blk { margin-top: 64px; }
.blk h2 { font-family: var(--serif); font-weight: 500; font-size: clamp(1.8rem, 3.6vw, 2.6rem); line-height: 1.1; letter-spacing: -.012em; }
.blk > p { margin-top: 12px; max-width: 44em; color: var(--ink-2); font-size: 1.05rem; }
.tw { margin-top: 22px; overflow-x: auto; border-radius: 20px; box-shadow: inset 0 0 0 1px var(--line), var(--shadow); background: var(--surface); }
table { width: 100%; border-collapse: collapse; font-size: .95rem; min-width: 620px; }
th, td { padding: 14px 16px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line); }
thead th { font-family: var(--mono); font-size: .72rem; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); background: var(--sunken); }
td.iris { background: #f4f0fd; font-weight: 500; }
th.iris { color: var(--accent); background: #ebe4fb; }
tbody th { font-weight: 600; width: 22%; }
tr:last-child td, tr:last-child th { border-bottom: 0; }
.wins, .cards { display: grid; gap: 14px; margin-top: 22px; }
.wins article, .cards a, .rank li { padding: 22px; border-radius: 20px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.wins h3, .cards h3, .rank h3 { font-family: var(--serif); font-weight: 500; font-size: 1.4rem; line-height: 1.15; }
.wins p, .cards p, .rank p { margin-top: 6px; color: var(--ink-2); font-size: .98rem; }
.cards a { text-decoration: none; transition: transform .2s ease, box-shadow .2s ease; }
.cards a:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 1px var(--line-2), var(--shadow); }
.cards .go { display: inline-block; margin-top: 10px; font-size: .9rem; font-weight: 500; color: var(--accent); }
.pains { margin-top: 18px; padding-left: 20px; color: var(--ink-2); max-width: 44em; }
.pains li { margin-top: 8px; }
.rank { list-style: none; display: grid; gap: 14px; margin-top: 22px; counter-reset: r; }
.rank li { position: relative; padding-left: 74px; counter-increment: r; }
.rank li::before { content: counter(r); position: absolute; left: 22px; top: 20px; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; background: var(--sunken); font-family: var(--serif); font-size: 1.2rem; }
.rank li.top { background: linear-gradient(180deg, #f4f0fd, #fffdf9); box-shadow: inset 0 0 0 1.5px #cbbcf3, var(--shadow); }
.rank li.top::before { background: var(--accent); color: #fff; }
.rank .tag { display: inline-block; margin-left: 8px; padding: 2px 10px; border-radius: 99px; font-family: var(--mono); font-size: .62rem; letter-spacing: .08em; text-transform: uppercase; vertical-align: middle; color: var(--accent); background: #e6dffa; }
.rank small { display: block; margin-top: 8px; color: var(--muted); font-size: .86rem; }
.rank a { color: inherit; }
.faq details { margin-top: 10px; padding: 18px 22px; border-radius: 18px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.faq summary { cursor: pointer; font-weight: 600; }
.faq details p { margin-top: 10px; color: var(--ink-2); }
.end { margin-top: 72px; padding: 44px 28px; border-radius: 28px; text-align: center; color: #f7f3ea; background: linear-gradient(180deg, #1f1838, #2a2047); }
.end h2 { font-family: var(--serif); font-weight: 500; font-size: clamp(2rem, 4.4vw, 3rem); line-height: 1.08; }
.end p { margin: 12px auto 0; max-width: 32em; color: #cfc6e8; }
.end .pill { margin-top: 22px; background: #fffdf9; color: var(--ink); }
.yes { color: #2f7a55; font-weight: 600; } .no { color: #b0412e; font-weight: 600; }
.note { margin-top: 28px; font-size: .84rem; color: var(--muted); max-width: 52em; }
@media (min-width: 760px) { .wins { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
"""

SHORT = {"board": "helps you find listings and be found.", "tool": "helps with parts of the process."}

NOTE = '<p class="note">Iris is our product, so we are not neutral. Descriptions of other products reflect what they publish; features and prices change, so check their sites before deciding. Spotted something out of date? Email <a href="mailto:support@nextquark.com">support@nextquark.com</a>.</p>'
END = f'<section class="end"><h2>Swipe right. We’ll handle the application.</h2><p>Start free with no card. Your first application can go in today.</p><a class="pill" href="{SIGNUP}">Try Iris free</a></section>'


def crumbs(*parts):
    out = ['<a href="/">Iris</a>']
    for label, href in parts:
        out.append("<span>/</span>" + (f'<a href="{href}">{e(label)}</a>' if href else f"<span>{e(label)}</span>"))
    return f'<nav class="crumbs" aria-label="Breadcrumb">{"".join(out)}</nav>'


def crumbs_ld(*parts):
    items = [("Iris", "/")] + list(parts)
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + h} for i, (n, h) in enumerate(items)]}


def faq_html(faq):
    return '<section class="blk faq"><h2>Frequently asked questions</h2>' + "".join(
        f"<details{' open' if i == 0 else ''}><summary>{e(q)}</summary><p>{e(a)}</p></details>" for i, (q, a) in enumerate(faq)) + "</section>"


def faq_ld(faq):
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}


def wins_html():
    return '<div class="wins">' + "".join(f"<article><h3>{e(t)}</h3><p>{e(p)}</p></article>" for t, p in IRIS_WINS) + "</div>"


def write(path, title, desc, body, ld):
    page(path, title, desc, CSS, f'<main class="wrap sx">{body}{NOTE}{END}</main>', ld=ld, ask=True)


def hero(badge, h1, lede, job, ctas):
    return f"""<section class="hx"><div class="hx-grid"><div>
<div class="badge">{badge}</div>
<h1>{h1}</h1>
<p class="lede">{lede}</p>
<div class="ctas">{ctas}</div><p style="margin-top:10px;font-size:.84rem;color:var(--muted)">Free to start. No card needed.</p>
</div>{phone(job)}</div></section>"""


def first_sentence(t):
    t = t.split('. ')[0].rstrip('.')
    return t[0].lower() + t[1:] if t.split(' ')[0] in ('A', 'An', 'The') else t


def alt_title(a):
    return f"Best {a['name']} alternative in {YEAR}: Iris"


def alternative(a):
    n = a["name"]
    path = f"alternatives/{a['slug']}"
    rows = "".join(f"<tr><th scope=\"row\">{label}</th><td class=\"iris\">{e(IRIS[k])}</td><td>{e(a['them'][k])}</td></tr>" for k, label in FEATURES)
    others = [o for o in ALTERNATIVES if o["slug"] != a["slug"] and o["group"] == a["group"]][:6]
    blog = f"iris-vs-{a['slug']}"
    blog_link = f' Read the full <a href="/blog/{blog}/">Iris vs {e(n)} comparison</a>.' if (BLOG / f"{blog}.md").exists() else ""
    faq = a["faq"] + [(f"Is Iris free?", "Yes. Iris is free to start with no card, and paid plans start at ₹499 or $19.99 a month for 75 applications. Prices are shown for your location.")]
    tldr = f"{n} is {first_sentence(a['what'])}. Iris is the {('job board' if a['group'] == 'board' else 'tool')} alternative that actually applies for you: swipe right and Iris's AI submits the application on the company's own careers page, or applies overnight with auto-apply. Stick with {n} if {a['pick_them']}"
    body = f"""{crumbs(("Alternatives", "/alternatives/"), (n, None))}
{hero(f"{e(n)} alternative · Updated December {YEAR}", f"{e(HOOKS.get(a['slug'], 'The best ' + n + ' alternative.'))}", f"{e(n)} {e(SHORT[a['group']])} Iris applies for you: swipe right and Iris’s AI submits the real application on the company’s own careers page.", PHONE_JOBS.get(a['slug']) or PHONE_JOBS[a['group']], f'<a class="pill" href="{SIGNUP}">Start applying free</a><a class="pill light" href="/compare/">See all comparisons</a>')}
<section class="picks"><div class="us"><small>Pick Iris if you</small><p>want real applications in early, on the company’s own portal, without filling in forms.</p></div><div><small>Pick {e(n)} if you</small><p>{e(a['pick_them'][0].upper() + a['pick_them'][1:])}</p></div></section>
<section class="tldr" aria-label="Summary"><b>In short</b>{e(tldr)}</section>
<section class="blk"><h2>What is {e(n)}?</h2><p>{e(a['what'])}</p></section>
<section class="blk"><h2>Why people look for a {e(n)} alternative</h2><ul class="pains">{''.join(f'<li>{e(p)}</li>' for p in a['pains'])}</ul></section>
<section class="blk"><h2>Iris vs {e(n)} at a glance</h2><div class="tw"><table><thead><tr><th></th><th class="iris">Iris</th><th>{e(n)}</th></tr></thead><tbody>{rows}</tbody></table></div><p style="margin-top:14px;color:var(--muted);font-size:.9rem">{blog_link.strip()}</p></section>
<section class="blk"><h2>Why job seekers switch to Iris</h2>{wins_html()}</section>
<section class="blk"><h2>When {e(n)} still makes sense</h2><p>Stick with {e(n)} if {e(a['pick_them'])} Many people use both: {e(n)} for what it does best, and Iris to get applications in early on the roles that fit.</p></section>
<section class="blk"><h2>Other {('job board' if a['group'] == 'board' else 'tool')} alternatives</h2><div class="cards">{''.join(f'<a href="/alternatives/{o["slug"]}/"><h3>{e(o["name"])} alternative</h3><p>{e(o["what"].split(". ")[0])}.</p><span class="go">Compare with Iris →</span></a>' for o in others)}</div></section>
{faq_html(faq)}"""
    title = alt_title(a)
    desc = f"The best {n} alternative: Iris applies for you. Swipe right and AI submits the application on the company's careers page. Compare features."
    ld = [crumbs_ld(("Alternatives", "/alternatives/"), (n, f"/{path}/")), faq_ld(faq)]
    write(path, title, desc, body, ld)


def best(b):
    path = f"best/{b['slug']}"
    items = []
    for i, (name, url, blurb, best_for) in enumerate(b["items"]):
        head = f'<a href="{url}">{e(name)}</a>' if url else e(name)
        tag = '<span class="tag">Our pick</span>' if i == 0 else ""
        items.append(f'<li class="{"top" if i == 0 else ""}"><h3>{head}{tag}</h3><p>{e(blurb)}</p><small>Best for {e(best_for)}</small></li>')
    others = [o for o in BEST if o["slug"] != b["slug"]][:6]
    faq = b["faq"]
    body = f"""{crumbs(("Best of", "/best/"), (b['title'].replace(' in 2026', ''), None))}
{hero(f"Updated December {YEAR}", e(b['title']), e(b['intro']), PHONE_JOBS["tool"] if "startup" in b["slug"] or "remote" in b["slug"] else PHONE_JOBS["board"], f'<a class="pill" href="{SIGNUP}">Try the #1 pick free</a>')}
<section class="tldr" aria-label="Summary"><b>In short</b>Our top pick is Iris: {e(IRIS_ITEM[2])}</section>
<section class="blk"><h2>The list</h2><ol class="rank">{''.join(items)}</ol></section>
<section class="blk"><h2>How we picked</h2><p>We ranked each option on what moves a job search forward: how fast your application reaches the employer, how much of the work it does for you, whether you stay in control of where you apply, and what it costs. Tools that only organise or advise rank below tools that get applications in.</p></section>
<section class="blk"><h2>Why Iris is our top pick</h2>{wins_html()}</section>
{faq_html(faq)}
<section class="blk"><h2>More lists</h2><div class="cards">{''.join(f'<a href="/best/{o["slug"]}/"><h3>{e(o["title"].replace(" in 2026", ""))}</h3><p>{e(o["intro"].split(". ")[0])}.</p><span class="go">Read the list →</span></a>' for o in others)}</div></section>"""
    ld = [crumbs_ld(("Best of", "/best/"), (b["title"], f"/{path}/")), faq_ld(faq),
          {"@context": "https://schema.org", "@type": "ItemList", "name": b["title"], "itemListElement": [
              {"@type": "ListItem", "position": i + 1, "name": it[0], "url": SITE + (it[1] or "/")} for i, it in enumerate(b["items"])]}]
    write(path, b["title"], b["desc"], body, ld)


def index_pages():
    boards = [a for a in ALTERNATIVES if a["group"] == "board"]
    tools = [a for a in ALTERNATIVES if a["group"] == "tool"]
    card = lambda a: f'<a href="/alternatives/{a["slug"]}/"><h3>{e(a["name"])} alternative</h3><p>{e(a["what"].split(". ")[0])}.</p><span class="go">Iris vs {e(a["name"])} →</span></a>'
    body = f"""{crumbs(("Alternatives", None))}
<h1>Iris vs the rest: <em>every alternative, compared.</em></h1>
<p class="lede">How Iris compares with the job boards and job-search tools people use today, and why more job seekers let Iris do the applying.</p>
<section class="blk"><h2>Job board alternatives</h2><div class="cards">{''.join(card(a) for a in boards)}</div></section>
<section class="blk"><h2>Tool alternatives</h2><div class="cards">{''.join(card(a) for a in tools)}</div></section>"""
    write("alternatives", f"Iris Alternatives and Comparisons ({YEAR})", "Compare Iris with LinkedIn Premium, Naukri, Indeed, Wellfound, LazyApply, Simplify, Jobright, Teal and more. See which one actually applies for you.",
          body, [crumbs_ld(("Alternatives", "/alternatives/"))])

    body = f"""{crumbs(("Best of", None))}
<h1>The best job search tools, <em>ranked.</em></h1>
<p class="lede">Lists of the best AI job tools, auto-apply apps and job sites for {YEAR}, for India, startups and remote work.</p>
<section class="blk"><div class="cards">{''.join(f'<a href="/best/{b["slug"]}/"><h3>{e(b["title"].replace(" in 2026", ""))}</h3><p>{e(b["intro"].split(". ")[0])}.</p><span class="go">Read the list →</span></a>' for b in BEST)}</div></section>"""
    write("best", f"Best Job Search Tools and Job Sites ({YEAR}) | Iris", "Ranked lists of the best AI job search tools, auto-apply tools, startup job sites and job apps in India for 2026.",
          body, [crumbs_ld(("Best of", "/best/"))])


# Feature matrix for /compare/: (label, iris, {slug: True/False/str})
MATRIX = [
    ("Submits the application for you", True, {"linkedin-premium": False, "naukri": False, "indeed": False, "wellfound": False, "lazyapply": True, "simplify": False, "jobright": "Autofill help", "teal": False, "jobcopilot": True}),
    ("Applies on the company's own careers page", True, {"linkedin-premium": False, "naukri": False, "indeed": False, "wellfound": False, "lazyapply": False, "simplify": True, "jobright": True, "teal": False, "jobcopilot": True}),
    ("You choose every job (or set a match threshold)", True, {"linkedin-premium": True, "naukri": True, "indeed": True, "wellfound": True, "lazyapply": False, "simplify": True, "jobright": True, "teal": True, "jobcopilot": False}),
    ("Works from your phone", True, {"linkedin-premium": True, "naukri": True, "indeed": True, "wellfound": True, "lazyapply": False, "simplify": "Limited", "jobright": True, "teal": "Limited", "jobcopilot": "Limited"}),
    ("Inbox that files recruiter replies by job", True, {"linkedin-premium": False, "naukri": False, "indeed": False, "wellfound": False, "lazyapply": False, "simplify": False, "jobright": False, "teal": False, "jobcopilot": False}),
    ("Free to start", True, {"linkedin-premium": True, "naukri": True, "indeed": True, "wellfound": True, "lazyapply": False, "simplify": True, "jobright": True, "teal": True, "jobcopilot": "Trial"}),
]


def compare_page():
    cols = ["linkedin-premium", "naukri", "indeed", "wellfound", "lazyapply", "simplify", "jobright", "teal", "jobcopilot"]
    names = {a["slug"]: a["name"] for a in ALTERNATIVES}
    mark = lambda v: '<span class="yes">✓</span>' if v is True else '<span class="no">✕</span>' if v is False else e(v)
    head = '<tr><th></th><th class="iris">Iris</th>' + "".join(f'<th><a href="/alternatives/{c}/">{e(names[c])}</a></th>' for c in cols) + "</tr>"
    rows = "".join(f'<tr><th scope="row">{e(l)}</th><td class="iris">{mark(i)}</td>' + "".join(f"<td>{mark(m.get(c))}</td>" for c in cols) + "</tr>" for l, i, m in MATRIX)
    posts = sorted(p.stem for p in BLOG.glob("iris-vs-*.md") if p.stem != "iris-vs-competitors")
    post_links = "".join(f'<a href="/blog/{s}/"><h3>Iris vs {e(s[8:].replace("-", " ").title())}</h3><span class="go">Read →</span></a>' for s in posts)
    body = f"""{crumbs(("Compare", None))}
{hero("Comparison · Updated December " + YEAR, "Iris vs every job search tool, <em>side by side.</em>", "Job boards help you find roles. Extensions help you fill in forms. Iris does the whole thing: finds the role, fills in the application and submits it on the company’s own portal, with one swipe.", PHONE_JOBS["board"], f'<a class="pill" href="{SIGNUP}">Try Iris free</a><a class="pill light" href="/alternatives/">All alternatives</a>')}
<section class="blk"><h2>The comparison table</h2><div class="tw"><table style="min-width:980px"><thead>{head}</thead><tbody>{rows}</tbody></table></div><p style="margin-top:10px;color:var(--muted);font-size:.86rem">✓ = yes, as generally offered today. Paid tiers and features change, so check each product’s site.</p></section>
<section class="blk"><h2>Why Iris comes out on top</h2>{wins_html()}</section>
<section class="blk"><h2>Head-to-head comparisons</h2><div class="cards">{post_links}</div></section>"""
    write("compare", f"Compare Iris with Other Job Search Tools ({YEAR})", "Iris compared with LinkedIn Premium, Naukri, Indeed, Wellfound, LazyApply, Simplify, Jobright, Teal and JobCopilot, feature by feature.",
          body, [crumbs_ld(("Compare", "/compare/"))])


for a in ALTERNATIVES:
    alternative(a)
for b in BEST:
    best(b)
index_pages()
compare_page()
print(f"built {len(ALTERNATIVES)} alternatives, {len(BEST)} lists, 2 indexes, /compare/")
