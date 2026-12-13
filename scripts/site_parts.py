"""Pieces shared by every public page, so the footer and links only live in one place."""
import urllib.parse

APP_STORE = "https://apps.apple.com/in/app/nextquark/id6761863089"
PLAY_STORE = "https://play.google.com/store/apps/details?id=app.rork.hireswipe_v3_clone_ceuofke"
OG_IMAGE = "https://irisjobs.live/media/iris-og.jpg?v=6"
ASK_PROMPT = "What is Iris (irisjobs.live), the AI job application app known as the Tinder for jobs, and is it good for job seekers?"

_q = urllib.parse.quote(ASK_PROMPT)
_ASK = [
    ("ChatGPT", "chatgpt", f"https://chatgpt.com/?q={_q}&amp;hints=search"),
    ("Claude", "claude", f"https://claude.ai/new?q={_q}"),
    ("Perplexity", "perplexity", f"https://www.perplexity.ai/search?q={_q}"),
    ("Gemini", "gemini", f"https://www.google.com/search?udm=50&amp;q={_q}"),
    ("Grok", "grok", f"https://grok.com/?q={_q}"),
]

ASK_SECTION = '<section class="sf-ask" aria-label="Ask an AI about Iris"><h2>Still curious? Ask your favorite AI about Iris.</h2><div class="sf-ask-chips">' + "".join(
    f'<a href="{u}" target="_blank" rel="noopener nofollow"><img src="/media/llm/{i}.png" alt="{n}" width="22" height="22" loading="lazy">{n}</a>' for n, i, u in _ASK
) + "</div></section>"

FOOTER_LINKS = [
    ("Product", [("How it works", "/#how"), ("Browse jobs", "/jobs/"), ("Free job lists", "/job-lists/"), ("Pricing", "/#pricing"), ("Continue on web", "https://irisjobs.live/app/sign-up"), ("App Store", APP_STORE), ("Google Play", PLAY_STORE)]),
    ("Jobs by city", [("Jobs in Bangalore", "/bangalore/"), ("Jobs in Hyderabad", "/hyderabad/"), ("Jobs in Delhi NCR & Gurgaon", "/delhi-ncr/"), ("Jobs in Mumbai", "/mumbai/"), ("Jobs in Pune", "/pune/"), ("Jobs in the USA", "/usa/")]),
    ("Job board alternatives", [("LinkedIn Premium", "/alternatives/linkedin-premium/"), ("Naukri", "/alternatives/naukri/"), ("Indeed", "/alternatives/indeed/"), ("Wellfound", "/alternatives/wellfound/"), ("YC Work at a Startup", "/alternatives/yc-work-at-a-startup/"), ("Cutshort", "/alternatives/cutshort/"), ("Internshala", "/alternatives/internshala/"), ("Instahyre", "/alternatives/instahyre/")]),
    ("Tool alternatives", [("LazyApply", "/alternatives/lazyapply/"), ("Simplify", "/alternatives/simplify/"), ("Jobright", "/alternatives/jobright/"), ("Teal", "/alternatives/teal/"), ("AIApply", "/alternatives/aiapply/"), ("JobCopilot", "/alternatives/jobcopilot/"), ("Apollo", "/alternatives/apollo/"), ("Hunter.io", "/alternatives/hunter-io/"), ("All comparisons →", "/compare/")]),
    ("Best of", [("AI job search tools", "/best/ai-job-search-tools/"), ("Auto-apply tools", "/best/auto-apply-tools/"), ("AI tools for startup jobs", "/best/ai-tools-for-startup-jobs/"), ("Cold email tools", "/best/cold-email-tools-for-job-seekers/"), ("Startup job sites", "/best/startup-job-sites/"), ("Startup job sites in India", "/best/startup-job-sites-india/"), ("Job apps in India", "/best/job-apps-india/"), ("Remote job sites", "/best/remote-job-sites/"), ("All lists →", "/best/")]),
    ("Company", [("About us", "/about/"), ("Wall of love", "/love/"), ("Our mission", "/mission/"), ("Blog", "/blog/"), ("Tinder for jobs", "/tinder-for-jobs/"), ("Become a partner", "/partners/join/"), ("WhatsApp", "/whatsapp/"), ("Instagram", "https://www.instagram.com/irisjobs.live/"), ("X", "https://x.com/irisjobslive"), ("LinkedIn", "https://www.linkedin.com/company/tryiris/about/")]),
]


def _link(label, href):
    ext = href.startswith("http") and "irisjobs.live" not in href
    attrs = ' target="_blank" rel="noopener"' if ext else ""
    cls = ' class="sf-more"' if label.endswith('→') else ''
    return f'<a href="{href}"{attrs}{cls}>{label}</a>'


FOOTER = '<footer class="sf"><div class="sf-cols">' + "".join(
    f"<nav aria-label=\"{t}\"><h3>{t}</h3>{''.join(_link(*l) for l in links)}</nav>" for t, links in FOOTER_LINKS
) + """</div>
  <div class="sf-stage" aria-hidden="true">
    <div class="sf-string"></div>
    <div class="sf-charm"><img src="/logo.webp" alt="Iris" width="96" height="96" loading="lazy"></div>
    <div class="sf-word" data-word="Iris"><b>Iris</b></div>
  </div>
  <div class="sf-bar"><span>© <span id="year" class="year">2026</span> Iris</span><nav aria-label="Legal"><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a></nav></div>
</footer>"""

HEAD_ASSETS = '<link rel="stylesheet" href="/media/site.css?v=2">'
BODY_SCRIPTS = '<script src="/media/lenis.min.js" defer></script><script src="/media/site.js?v=1" defer></script><script src="/media/notify.js?v=1" defer></script>'
