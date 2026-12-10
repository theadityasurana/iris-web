"""Animated Iris-app phone mock-up (swipe right → applied → recruiter reply), shared by the SEO pages and the blog."""
import html
e = html.escape

PHONE_CSS = r"""
.hx { position: relative; isolation: isolate; margin: 0 calc(50% - 50vw); padding: 0 calc(50vw - 50%); padding-top: 40px; padding-bottom: 56px; }
.hx::before { content: ''; position: absolute; inset: -90px 0 0; z-index: -1; background: linear-gradient(180deg, rgba(248,245,239,0) 55%, var(--bg) 100%), url(/media/auth-clouds-poster.webp) 50% 30% / cover no-repeat; opacity: .9; }
.hx-grid { display: grid; gap: 40px; align-items: center; }
.hx .badge { display: inline-flex; margin-top: 22px; padding: 5px 12px; border-radius: 99px; background: rgba(255,255,255,.75); box-shadow: inset 0 0 0 1px rgba(35,32,27,.08); font-size: .8rem; color: var(--ink-2); }
.hx h1 { margin-top: 14px; }
.ph { position: relative; justify-self: center; width: 300px; padding: 9px; border-radius: 46px; background: linear-gradient(145deg, #3a3a3c, #0d0d0e); box-shadow: 0 50px 90px -30px rgba(40,30,70,.55), 0 0 0 1px rgba(255,255,255,.2) inset; }
.ph-s { position: relative; height: 560px; overflow: hidden; border-radius: 38px; background: #f6f5f9; }
.ph-isl { position: absolute; top: 9px; left: 50%; width: 92px; height: 26px; margin-left: -46px; border-radius: 99px; background: #000; z-index: 4; }
.ph-st { display: flex; justify-content: space-between; padding: 14px 24px 0; font-size: .74rem; font-weight: 600; }
.ph-top { display: flex; align-items: center; justify-content: space-between; padding: 22px 18px 6px; }
.ph-top b { display: flex; align-items: center; gap: 7px; font-family: var(--serif); font-size: 1.3rem; font-weight: 500; }
.ph-top img { width: 24px; height: 24px; border-radius: 6px; }
.ph-top span { font-size: .7rem; color: var(--muted); }
.ph-deck { position: relative; height: 330px; margin: 8px 16px 0; }
.ph-card { position: absolute; inset: 0; padding: 18px; border-radius: 24px; background: #fff; box-shadow: 0 14px 30px rgba(30,24,60,.12); }
.ph-card.back { transform: scale(.94) translateY(14px); opacity: .7; }
.ph-card.front { animation: phSwipe 6s ease-in-out infinite; }
.ph-logo { width: 54px; height: 54px; display: grid; place-items: center; border-radius: 15px; background: linear-gradient(135deg, #7c54ff, #5536c4); color: #fff; font-family: var(--serif); font-size: 1.6rem; }
.ph-card h4 { margin-top: 14px; font-family: var(--serif); font-weight: 500; font-size: 1.45rem; line-height: 1.1; }
.ph-card .co { margin-top: 4px; font-size: .86rem; color: var(--ink-2); }
.ph-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.ph-chips i { font-style: normal; padding: 4px 10px; border-radius: 99px; background: #f1eefb; font-size: .72rem; color: #4a3aa0; }
.ph-match { margin-top: 16px; font-size: .78rem; color: var(--muted); }
.ph-bar { height: 6px; margin-top: 6px; border-radius: 99px; background: #eee; overflow: hidden; }
.ph-bar span { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #7c54ff, #2f7a55); }
.ph-stamp { position: absolute; top: 22px; right: 16px; padding: 4px 10px; border: 2.5px solid #2f7a55; border-radius: 8px; color: #2f7a55; font-weight: 700; font-size: .8rem; letter-spacing: .08em; transform: rotate(12deg); opacity: 0; animation: phStamp 6s ease-in-out infinite; }
.ph-btns { display: flex; justify-content: center; gap: 22px; margin-top: 18px; }
.ph-btns i { width: 52px; height: 52px; display: grid; place-items: center; border-radius: 50%; background: #fff; box-shadow: 0 8px 18px rgba(30,24,60,.12); font-style: normal; font-size: 1.3rem; }
.ph-btns i.yes { color: #2f7a55; animation: phPress 6s ease-in-out infinite; } .ph-btns i.no { color: #b0412e; }
.ph-toast { position: absolute; left: 12px; right: 12px; top: 40px; display: flex; gap: 10px; padding: 11px 12px; border-radius: 18px; background: rgba(255,255,255,.96); box-shadow: 0 16px 34px rgba(30,24,60,.2); font-size: .74rem; line-height: 1.3; opacity: 0; transform: translateY(-14px); z-index: 5; }
.ph-toast img { width: 30px; height: 30px; border-radius: 8px; }
.ph-toast b { display: block; font-size: .78rem; }
.ph-toast.t1 { animation: phT1 6s ease-in-out infinite; } .ph-toast.t2 { animation: phT2 6s ease-in-out infinite; }
@keyframes phSwipe { 0%, 22% { transform: none; opacity: 1; } 38% { transform: translateX(130%) rotate(16deg); opacity: 0; } 39%, 88% { transform: translateX(130%); opacity: 0; } 89% { transform: scale(.94) translateY(14px); opacity: 0; } 100% { transform: none; opacity: 1; } }
@keyframes phStamp { 0%, 16% { opacity: 0; transform: rotate(12deg) scale(1.4); } 22%, 34% { opacity: 1; transform: rotate(12deg) scale(1); } 38%, 100% { opacity: 0; } }
@keyframes phPress { 0%, 14%, 24%, 100% { transform: none; } 18% { transform: scale(.88); } }
@keyframes phT1 { 0%, 38% { opacity: 0; transform: translateY(-14px); } 44%, 62% { opacity: 1; transform: none; } 68%, 100% { opacity: 0; transform: translateY(-14px); } }
@keyframes phT2 { 0%, 66% { opacity: 0; transform: translateY(-14px); } 72%, 92% { opacity: 1; transform: none; } 98%, 100% { opacity: 0; transform: translateY(-14px); } }
@media (prefers-reduced-motion: reduce) { .ph-card.front, .ph-stamp, .ph-btns i.yes, .ph-toast { animation: none; } .ph-toast.t1 { opacity: 1; transform: none; } }
.picks { display: grid; gap: 14px; margin-top: 8px; }
.picks div { padding: 22px; border-radius: 20px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.picks div.us { background: linear-gradient(180deg, #f4f0fd, #fffdf9); box-shadow: inset 0 0 0 1.5px #cbbcf3; }
.picks small { font-family: var(--mono); font-size: .68rem; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
.picks p { margin-top: 6px; font-family: var(--serif); font-size: 1.3rem; line-height: 1.25; }
@media (min-width: 900px) { .hx-grid { grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); } .picks { grid-template-columns: 1fr 1fr; } }
"""
def phone(job, note="Applied on the company’s careers page"):
    title, co, loc, match = job
    return f"""<div class="ph" aria-label="Iris app: swiping right on a job applies to it"><div class="ph-s">
  <div class="ph-isl"></div><div class="ph-st"><span>9:41</span><span>●●●</span></div>
  <div class="ph-toast t1"><img src="/logo.webp" alt="" width="30" height="30"><div><b>Application submitted ✓</b>{e(title)} · {e(note)}</div></div>
  <div class="ph-toast t2"><img src="/logo.webp" alt="" width="30" height="30"><div><b>Recruiter replied</b>“Thanks for applying. Are you free for a quick call this week?”</div></div>
  <div class="ph-top"><b><img src="/logo.webp" alt="" width="24" height="24">Iris</b><span>Matched for you</span></div>
  <div class="ph-deck">
    <div class="ph-card back"></div>
    <div class="ph-card front"><div class="ph-logo">{e(co[0])}</div><h4>{e(title)}</h4><div class="co">{e(co)}</div>
      <div class="ph-chips"><i>{e(loc)}</i><i>Posted 2h ago</i><i>Full-time</i></div>
      <div class="ph-match">{match}% match with your resume</div><div class="ph-bar"><span style="width:{match}%"></span></div>
      <div class="ph-stamp">APPLIED</div></div>
  </div>
  <div class="ph-btns"><i class="no">✕</i><i>★</i><i class="yes">♥</i></div>
</div></div>"""

