"""Page shell shared by the static marketing pages (nav, base styles, head tags, footer)."""
import html, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from site_parts import ASK_SECTION, BODY_SCRIPTS, FOOTER, HEAD_ASSETS, OG_IMAGE

PUB = Path(__file__).resolve().parent.parent / "public"
SITE = "https://irisjobs.live"
e = html.escape

BASE = """
:root { --bg: #f8f5ef; --sunken: #f1ecdf; --surface: #fffdf9; --ink: #23201b; --ink-2: #4e4a41; --muted: #797366; --line: #e8e2d7; --line-2: #d8d1c4; --accent: #5536c4; --serif: 'EB Garamond', Georgia, serif; --sans: 'DM Sans', -apple-system, 'Segoe UI', sans-serif; --mono: 'JetBrains Mono', ui-monospace, monospace; --shadow: 0 1px 2px rgba(58,48,30,.05), 0 12px 32px rgba(58,48,30,.08); --shadow-lg: 0 2px 6px rgba(58,48,30,.06), 0 36px 80px rgba(58,48,30,.2); }
* { margin: 0; padding: 0; box-sizing: border-box; -webkit-font-smoothing: antialiased; }
html { background: var(--bg); }
body { font-family: var(--sans); color: var(--ink); background: var(--bg); line-height: 1.55; overflow-x: hidden; }
a { color: inherit; }
img { display: block; max-width: 100%; }
em { font-style: italic; color: var(--accent); }
.overline { font-family: var(--mono); font-size: .69rem; font-weight: 500; letter-spacing: .15em; text-transform: uppercase; color: var(--muted); }
.wrap { width: 100%; max-width: 1120px; margin: 0 auto; padding-left: 20px; padding-right: 20px; }
.pill { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 46px; padding: 0 22px; border-radius: 999px; background: var(--ink); color: #fffdf9; font-weight: 500; text-decoration: none; white-space: nowrap; box-shadow: inset 0 -2px 0 #d9a441, 0 10px 22px rgba(35,32,27,.18); }
.pill.light { background: var(--surface); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line-2); }
.nav { position: sticky; top: 12px; z-index: 20; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: calc(100% - 24px); max-width: 1180px; margin: 12px auto 0; padding: 8px 8px 8px 16px; border-radius: 999px; background: rgba(255,253,249,.82); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: inset 0 0 0 1px var(--line), var(--shadow); }
.brand { display: flex; align-items: center; gap: 9px; font-family: var(--serif); font-weight: 500; font-size: 1.5rem; text-decoration: none; }
.brand img { width: 30px; height: 30px; border-radius: 8px; }
.nav-r { display: flex; align-items: center; gap: 20px; font-weight: 500; font-size: .93rem; color: var(--ink-2); }
.nav-r a:not(.pill) { display: none; text-decoration: none; }
.nav-r .pill { height: 42px; }
h1.big { font-family: var(--serif); font-weight: 500; font-size: clamp(3rem, 8.4vw, 6.2rem); line-height: 1; letter-spacing: -.026em; }
h2.t { font-family: var(--serif); font-weight: 500; font-size: clamp(2.1rem, 4.6vw, 3.3rem); line-height: 1.08; letter-spacing: -.016em; }
@media (min-width: 860px) { .nav-r a:not(.pill) { display: inline; } }
"""

NAV = f"""<nav class="nav" aria-label="Main"><a class="brand" href="/"><img src="/logo.webp" alt="Iris logo" width="30" height="30">Iris</a><div class="nav-r"><a href="/jobs/">Jobs</a><a href="/#pricing">Pricing</a><a href="/blog/">Blog</a><a href="/app/sign-in">Sign in</a><a class="pill" href="https://irisjobs.live/app/sign-up">Get started</a></div></nav>"""


def page(path, title, desc, css, body, ld=None, ask=True):
    url = f"{SITE}/{path}/"
    d = PUB / path
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#f8f5ef">
  <title>{e(title)}</title>
  <meta name="description" content="{e(desc)}">
  <link rel="canonical" href="{url}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{url}">
  <meta property="og:site_name" content="Iris">
  <meta property="og:title" content="{e(title)}">
  <meta property="og:description" content="{e(desc)}">
  <meta property="og:image" content="{OG_IMAGE}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{e(title)}">
  <meta name="twitter:description" content="{e(desc)}">
  <meta name="twitter:image" content="{OG_IMAGE}">
  <link rel="icon" type="image/png" href="/favicon-48.png">
  <link rel="apple-touch-icon" href="/icon-192.png">
  {f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ''}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=EB+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  {HEAD_ASSETS}
  <style>{BASE}{css}</style>
</head>
<body>
{NAV}
{body}
{ASK_SECTION if ask else ''}
{FOOTER}
{BODY_SCRIPTS}
<script>document.getElementById('year').textContent = new Date().getFullYear();</script>
</body>
</html>
""")
