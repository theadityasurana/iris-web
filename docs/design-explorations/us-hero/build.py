"""US hero copy variants: the real home page, only the hero copy changed, screenshotted with headless Chrome."""
import os, re, subprocess
ROOT = '/Users/adityasurana7/Desktop/iris-web'
OUT = f'{ROOT}/docs/design-explorations/us-hero'
TMP = '/private/tmp/claude-501/s/447776420488/scratchpad/ushero'
os.makedirs(TMP, exist_ok=True)
src = open(f'{ROOT}/public/index.html').read()
V = {
 'opt-1-apply-to-companies-that-hire-international-grads': (
   'On OPT? Apply to the companies that hire international grads. <em>Hands off.</em>',
   "Iris watches 18,000+ visa-sponsoring companies' career pages and sends a tailored résumé the moment a role that fits you goes up."),
 'opt-2-your-opt-clock-is-ticking': (
   'Your OPT clock is ticking. <em>Apply to everything.</em>',
   "Swipe right on jobs from 18,000+ visa-sponsoring companies and Iris applies in seconds, so every week of your OPT goes to interviews, not forms."),
 'opt-3-dont-spend-your-opt-on-forms': (
   "Don't spend your OPT filling in forms. <em>Let Iris apply.</em>",
   '2 million+ jobs open to sponsorship. Iris tailors your résumé, fills every application and sends it before the role fills up.'),
 'h1b-1-find-the-companies-that-will-sponsor': (
   'Find the companies that will sponsor your H-1B. <em>Then apply in one swipe.</em>',
   '18,000+ sponsoring companies and 2 million+ jobs in one place. Iris tailors your résumé and submits it for you.'),
 'h1b-2-be-first-to-every-sponsoring-job': (
   'Be the first to apply to every H-1B sponsoring job. <em>Hands off.</em>',
   "Iris watches 18,000+ H-1B sponsoring companies' career pages and sends a tailored résumé the moment a role that fits you goes up."),
 'h1b-3-your-sponsor-is-hiring': (
   'Your H-1B sponsor is hiring right now. <em>Be the first to apply.</em>',
   '2 million+ jobs from 18,000+ companies that sponsor visas. Swipe right and Iris applies in seconds.'),
}
for name, (h1, sub) in V.items():
    h = src.replace('<head>', '<head><base href="https://irisjobs.live/">', 1)
    h = re.sub(r'(<h1 class="headline" id="page-title">).*?(</h1>)', lambda m: m.group(1) + h1 + m.group(2), h, 1, re.S)
    h = re.sub(r'(<p class="sub" id="page-bio">).*?(</p>)', lambda m: m.group(1) + sub + m.group(2), h, 1, re.S)
    h = h.replace('data-base="14500">14,500</div><div class="lc-lbl">partner companies', 'data-base="18000">18,000</div><div class="lc-lbl">sponsoring companies')
    h = h.replace('<div class="lc-lbl">open jobs</div>', '<div class="lc-lbl">jobs open to sponsorship</div>')
    h = h.replace('data-base="14500">14,500</span> companies', 'data-base="18000">18,000</span> companies')
    h = h.replace(".lc-num[data-base], .live-inline[data-base]", ".frozen-none")
    h = h.replace('</head>', '<style>[class*=toast],#toast,.push-toast{display:none!important}</style></head>', 1)
    f = f'{TMP}/{name}.html'; open(f, 'w').write(h)
    subprocess.run(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--hide-scrollbars', f'--screenshot={OUT}/{name}.png',
                    '--window-size=1440,1000', '--virtual-time-budget=2500', 'file://' + f], capture_output=True)
print(sorted(os.listdir(OUT)))
