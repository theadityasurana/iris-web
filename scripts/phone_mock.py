"""Animated Iris-app phone mock-up, laid out like the app's Jobs (swipe) screen:
the card gets the APPLY stamp, swipes right, then "submitted" and "recruiter replied" notifications.
Shared by the SEO pages and the blog."""
import html
e = html.escape

PHONE_CSS = r"""
.hx { position: relative; isolation: isolate; margin: 0 calc(50% - 50vw); padding: 0 calc(50vw - 50%); padding-top: 40px; padding-bottom: 56px; }
.hx::before { content: ''; position: absolute; inset: -90px 0 0; z-index: -1; background: linear-gradient(180deg, rgba(248,245,239,0) 55%, var(--bg) 100%), url(/media/auth-clouds-poster.webp) 50% 30% / cover no-repeat; opacity: .9; }
.hx-grid { display: grid; gap: 40px; align-items: center; }
.hx .badge { display: inline-flex; margin-top: 22px; padding: 5px 12px; border-radius: 99px; background: rgba(255,255,255,.75); box-shadow: inset 0 0 0 1px rgba(35,32,27,.08); font-size: .8rem; color: var(--ink-2); }
.hx h1 { margin-top: 14px; }
.picks { display: grid; gap: 14px; margin-top: 8px; }
.picks div { padding: 22px; border-radius: 20px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.picks div.us { background: linear-gradient(180deg, #f4f0fd, #fffdf9); box-shadow: inset 0 0 0 1.5px #cbbcf3; }
.picks small { font-family: var(--mono); font-size: .68rem; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
.picks p { margin-top: 6px; font-family: var(--serif); font-size: 1.3rem; line-height: 1.25; }
@media (min-width: 900px) { .hx-grid { grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); } .picks { grid-template-columns: 1fr 1fr; } }
.ph { position: relative; justify-self: center; width: 310px; max-width: 100%; padding: 10px; border-radius: 48px; text-align: left; background: #0c0c0d; box-shadow: 0 40px 80px -24px rgba(40,30,70,.55), inset 0 0 0 1px rgba(255,255,255,.14); font-family: 'DM Sans', -apple-system, sans-serif; }
.ph-s { position: relative; display: flex; flex-direction: column; height: 600px; overflow: hidden; border-radius: 38px; background: #fff; color: #111; }
.ph-isl { position: absolute; left: 50%; top: 9px; width: 84px; height: 24px; margin-left: -42px; border-radius: 12px; background: #0c0c0d; z-index: 6; }
.ph-top { display: flex; align-items: center; justify-content: space-between; padding: 40px 14px 8px 18px; }
.ph-top b { font-family: 'EB Garamond', Georgia, serif; font-size: 1.85rem; font-weight: 500; line-height: 1; color: #6d4ae0; }
.ph-top span { display: flex; gap: 5px; }
.ph-top i { width: 28px; height: 28px; border-radius: 50%; background: #f7f5f1; box-shadow: inset 0 0 0 1px #e6e3dd; }
.ph-deck { position: relative; flex: 1; min-height: 0; margin: 0 10px; }
.ph-card { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 12px 12px 10px; overflow: hidden; border-radius: 18px; text-align: center; background: #fff; box-shadow: inset 0 0 0 1px #ececea; }
.ph-card.back { transform: scale(.96) translateY(8px); opacity: .6; }
.ph-card.front { box-shadow: inset 0 0 0 1px #ececea, 0 10px 24px rgba(30,24,60,.08); animation: phSwipe 6s ease-in-out infinite; }
.ph-logo { display: grid; place-items: center; width: 74px; height: 74px; margin: 0 auto; border-radius: 18px; background: #f7f5f1; font-family: 'EB Garamond', Georgia, serif; font-size: 2.2rem; color: #5536c4; }
.ph-co { margin-top: 10px; font-size: .92rem; font-weight: 500; }
.ph-title { margin-top: 3px; font-size: 1.28rem; font-weight: 500; line-height: 1.2; }
.ph-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 12px; }
.ph-chips span { padding: 4px 10px; border-radius: 99px; font-size: .76rem; font-weight: 500; line-height: 1.3; white-space: nowrap; }
.ph-skl { margin-top: 12px; text-align: left; font-size: .82rem; font-weight: 500; }
.ph-skills { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; margin-top: 6px; }
.ph-skills span { padding: 4px 10px; border-radius: 99px; font-size: .74rem; font-weight: 500; color: #fff; background: #111; white-space: nowrap; }
.ph-fit { align-self: flex-end; margin-top: auto; padding: 8px 14px; border-radius: 99px; font-size: .78rem; font-weight: 500; color: #fff; background: #d9a52a; }
.ph-apply { position: absolute; top: 40px; left: 24px; padding: 4px 12px; border-radius: 8px; background: #2f7a55; border: 2px solid #2f7a55; color: #fff; font-size: 1.3rem; font-weight: 600; letter-spacing: 2px; transform: rotate(-12deg); opacity: 0; animation: phStamp 6s ease-in-out infinite; }
.ph-tap { padding: 7px 0 0; text-align: center; font-size: .78rem; font-weight: 500; }
.ph-nav { display: flex; justify-content: space-around; align-items: center; padding: 8px 22px 6px; }
.ph-nav i { width: 12px; height: 12px; border-radius: 50%; background: #c8c6c1; }
.ph-nav i:nth-child(3) { background: #111; width: 14px; height: 14px; }
.ph-home { width: 100px; height: 4px; margin: 2px auto 8px; border-radius: 4px; background: #c8c6c1; }
.ph-toast { position: absolute; left: 10px; right: 10px; top: 40px; display: flex; gap: 10px; padding: 11px 12px; border-radius: 18px; background: rgba(255,255,255,.97); box-shadow: 0 16px 34px rgba(30,24,60,.22); font-size: .74rem; line-height: 1.3; text-align: left; opacity: 0; transform: translateY(-14px); z-index: 7; }
.ph-toast img { width: 30px; height: 30px; border-radius: 8px; }
.ph-toast b { display: block; font-size: .78rem; }
.ph-toast.t1 { animation: phT1 6s ease-in-out infinite; } .ph-toast.t2 { animation: phT2 6s ease-in-out infinite; }
@keyframes phSwipe { 0%, 24% { transform: none; opacity: 1; } 38% { transform: translateX(130%) rotate(16deg); opacity: 0; } 39%, 88% { transform: translateX(130%); opacity: 0; } 89% { transform: scale(.96) translateY(8px); opacity: 0; } 100% { transform: none; opacity: 1; } }
@keyframes phStamp { 0%, 12% { opacity: 0; } 20%, 34% { opacity: 1; } 38%, 100% { opacity: 0; } }
@keyframes phT1 { 0%, 38% { opacity: 0; transform: translateY(-14px); } 44%, 62% { opacity: 1; transform: none; } 68%, 100% { opacity: 0; transform: translateY(-14px); } }
@keyframes phT2 { 0%, 66% { opacity: 0; transform: translateY(-14px); } 72%, 92% { opacity: 1; transform: none; } 98%, 100% { opacity: 0; transform: translateY(-14px); } }
@media (prefers-reduced-motion: reduce) { .ph-card.front, .ph-apply, .ph-toast { animation: none; } .ph-toast.t1 { opacity: 1; transform: none; } }
"""

CHIP_COLORS = [("#ede9fe", "#5b34c9"), ("#dcfce7", "#1c7a43"), ("#ffedd5", "#b4560f"), ("#f1f0ee", "#4e4a41"), ("#dbeafe", "#2159b5"), ("#f1f0ee", "#4e4a41")]


def phone(job):
    company, title, industry, ctype, mode, exp, skills = job
    chips = "".join(f'<span style="background:{bg};color:{fg}">{e(t)}</span>' for t, (bg, fg) in zip([industry, ctype, "Full-time", mode, exp, "2 hours ago"], CHIP_COLORS))
    sk = "".join(f"<span>{e(s)}</span>" for s in skills)
    card = lambda cls, inner: f'<div class="ph-card {cls}">{inner}</div>'
    inner = (f'<div class="ph-logo">{e(company[0])}</div><div class="ph-co">{e(company)}</div><div class="ph-title">{e(title)}</div>'
             f'<div class="ph-chips">{chips}</div><div class="ph-skl">Skills</div><div class="ph-skills">{sk}</div><div class="ph-fit">Check FIT Score</div>')
    return f"""<div class="ph" aria-label="The Iris app: swipe right on a job and Iris applies"><div class="ph-s">
  <div class="ph-isl"></div>
  <div class="ph-toast t1"><img src="/logo.webp" alt="Iris" width="30" height="30"><div><b>Application submitted ✓</b>{e(title)} at {e(company)}, on their careers page</div></div>
  <div class="ph-toast t2"><img src="/logo.webp" alt="Iris" width="30" height="30"><div><b>Recruiter replied</b>“Thanks for applying. Are you free for a quick call this week?”</div></div>
  <div class="ph-top"><b>Iris</b><span><i></i><i></i><i></i><i></i></span></div>
  <div class="ph-deck">{card("back", "")}{card("front", inner + '<div class="ph-apply">APPLY</div>')}</div>
  <div class="ph-tap">Tap to see full details</div>
  <div class="ph-nav"><i></i><i></i><i></i><i></i><i></i></div><div class="ph-home"></div>
</div></div>"""
