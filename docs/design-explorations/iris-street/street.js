// Shared jobs use the marketing layout with a different first section.
if (!/^\/(invite|post|iris)(\/|$)/.test(location.pathname)) {
(() => {
  const get = selector => document.querySelector(selector)
  const hero = get('.hero-first, #shared-role')
  const placed = get('#placed')
  const watch = get('#watch')
  hero.after(placed)
  get('.nav-brand').after(Object.assign(document.createElement('div'), {className:'middle'}))
  get('.middle').innerHTML = '<a href="#how">How it works</a><a href="/jobs/">Jobs</a><a href="#love">Love ❤️</a><a href="/blog/">Blog</a>'
  get('.nav-right').querySelectorAll('.nav-links').forEach(a => {if(a.textContent !== 'Sign in') a.remove()})
  // Reuse the desktop links in a disclosure when the navigation collapses.
  const nav = get('.nav')
  const links = get('.middle')
  links.id = 'site-links'
  const menu = document.createElement('button')
  menu.type = 'button'
  menu.className = 'mobile-menu'
  menu.setAttribute('aria-controls', links.id)
  menu.setAttribute('aria-label', 'Navigation menu')
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open))
    links.classList.toggle('open', open)
  }
  toggleMenu(false)
  links.before(menu)
  menu.onclick = () => toggleMenu(!links.classList.contains('open'))
  links.addEventListener('click', () => toggleMenu(false))
  document.addEventListener('click', event => {
    if (!nav.contains(event.target)) toggleMenu(false)
  })
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && links.classList.contains('open')) {
      toggleMenu(false)
      menu.focus()
    }
  })
  nav.addEventListener('focusout', event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) toggleMenu(false)
  })
  matchMedia('(max-width:900px)').addEventListener('change', () => toggleMenu(false))
  watch.insertAdjacentHTML('afterend',`
    <section class="comparison">
      <h2 class="title">What changes when <em>Iris applies?</em></h2>
      <div class="letters">
        <article><header>Applying by hand</header>
          <p><b>Find an opening</b>Check the same career pages every morning.</p>
          <p><b>Update your résumé</b>Rewrite bullet points and export another PDF.</p>
          <p><b>Fill out the application</b>Retype your work history, then check your inbox for a reply.</p>
        </article>
        <article><header><img src="/logo.webp" alt="">With Iris</header>
          <p><b>New match <mark>found</mark></b>Iris checks new roles against your résumé and preferences.</p>
          <p><b>Résumé <mark>tailored</mark></b>Iris highlights relevant experience and checks formatting for the applicant tracking system.</p>
          <p><b>Application <mark>tracked</mark></b>Approve each submission or switch on autopilot. Replies stay with the role.</p>
        </article>
      </div>
    </section>`)
  const logo = name => {
    const i = LOGOS.names.indexOf(name==='LinkedIn'?'Linkedin':name)
    const cols = LOGOS.sprite.cols, rows = Math.ceil(LOGOS.names.length/cols)
    return `<i style="background-size:${cols*100}% ${rows*100}%;background-position:${100*(i%cols)/(cols-1)}% ${100*Math.floor(i/cols)/(rows-1)}%"></i>`
  }
  // Each facade uses a window onto the same 2172 x 724 panorama.
  const building = ([name,x,end,top],order) => {
    const w=end-x, h=724-top
    return `<div class="lot ${h>300?"tower":""}" style="--w:${h>300?w*.67:w};--h:${h>300?h*.67:h};--delay:${order*65+140}ms">
      <div class="rise-up"><div class="house">
        <div class="front" style="background-size:${2172/w*100}% ${724/h*100}%;background-position:${x/(2172-w)*100}% bottom"></div>
        <i data-name="${name}">${logo(name)}</i>
      </div></div></div>`
  }
  const left = [['Linear',0,218,0],['Notion',218,377,239],['Lovable',377,510,348]]
  const right = [['Airtable',1702,1829,348],['LinkedIn',1829,1985,154],['Uber',1985,2172,0]]
  const shops = [['Figma',510,703,510],['Stripe',703,946,505],['OpenAI',946,1144,509],['Replit',1144,1336,512],['Perplexity',1336,1492,524],['Supabase',1492,1702,539]]
  // Reuse individual storefronts from the hero panorama as section illustrations.
  function storefront([,x,end,top]){
    const w=end-x, h=724-top
    return `<span aria-hidden="true" class="storefront" style="aspect-ratio:${w}/${h};background-size:${2172/w*100}% ${724/h*100}%;background-position:${x/(2172-w)*100}% bottom"></span>`
  }
  document.querySelectorAll('.surface').forEach((card,i)=>{
    card.insertAdjacentHTML('beforeend',storefront(shops[[0,2,3,5][i]]))
  })
  get('.band img').remove()
  get('.band').insertAdjacentHTML('beforeend',storefront(left[1])+storefront(right[1]))
  get('.faq').closest('section').querySelector('.sec-head').insertAdjacentHTML('afterbegin',storefront(shops[1]))
  if (hero.id !== 'shared-role') {
    const stats = get('.live-strip')
    const scene = get('.hero-art')
    const phones = get('.hero-phones')
    const clips = [...phones.querySelectorAll('video')]
    const toggle = phones.querySelector('.demo-toggle')
    let paused = false
    function playPreviews() {
      const play = !paused && !document.hidden
      toggle.setAttribute('aria-label', paused ? 'Play previews' : 'Pause previews')
      toggle.classList.toggle('paused', paused)
      clips.forEach(clip => {
        clip.muted = true
        clip.autoplay = play
        if (!play) clip.pause()
        else clip.play().catch(error => {
          // Low-power mode can require a tap even for muted inline video.
          if (error.name === 'NotAllowedError' && !paused) {
            paused = true
            playPreviews()
          }
        })
      })
    }
    toggle.onclick = () => { paused = !paused; playPreviews() }
    document.addEventListener('visibilitychange', playPreviews)
    window.addEventListener('pageshow', playPreviews)
    const counter=get('.live-inline')
    get('#page-bio').replaceChildren('Iris watches an estimated ',counter,' company career pages, tailors your résumé, and applies as soon as a matching job opens.')
    stats.setAttribute('aria-label','Estimated Iris activity')
    stats.insertAdjacentHTML('afterend','<p class="estimated">Estimates updated every minute</p>')
    get('.ctas-row').prepend(get('#web-cta'))
    get('#web-cta').innerHTML = 'Continue on web <span>↗</span>'
    get('.actions-col').after(Object.assign(document.createElement('div'), {
      className:'benefits',innerHTML:'<span>Start free</span><span>No card needed</span><a href="#watch">See Iris in action ↓</a>'
    }))
    get('.hero-copy').append(get('.hero-proof'),stats,get('.estimated'))
    get('.hero-grid').before(get('.backers'))
    get('.backers').append(get('.rated'))
    get('.backers').prepend(get('.bk.ph'))
    get('#page-title').innerHTML = 'Be the first to apply to<br>every job that fits you.<br><em>Hands off.</em>'
    stats.querySelectorAll('.lc-top').forEach((el,i) => {
      el.innerHTML = ['<svg><use href="#lg-gmail"/></svg>','<img src="/logo.webp" alt="">','<svg><use href="#lg-msft"/></svg>'][i]
    })
    const line = [...left,...shops,...right]
    scene.innerHTML = '<div class="parade">'+line.map(building).join('')+'</div>'
    const parade = get('.parade')
    if (get('#actions').children.length < 2) get('#actions').innerHTML = pillHtml(APP_STORE, 'App Store', APPLE_SVG) + pillHtml(PLAY_STORE, 'Google Play', PLAY_SVG)
    scene.removeAttribute('aria-hidden')
    scene.setAttribute('aria-label','Companies where Iris users have found jobs')
    scene.setAttribute('role','group')
    scene.insertAdjacentHTML('beforeend','<button type="button" class="replay" aria-label="Replay building entrance" title="Replay building entrance">↻</button>')
    function enter() {
      scene.classList.remove('ready')
      const middle=hero.clientWidth/2
      parade.querySelectorAll('.lot').forEach(lot=>{
        const distance=Math.abs(lot.offsetLeft+lot.offsetWidth/2-middle)/middle
        lot.style.setProperty('--delay',Math.round(100+Math.min(distance,1)*415)+'ms')
      })
      requestAnimationFrame(() => requestAnimationFrame(() => scene.classList.add('ready')))
    }
    get('.replay').onclick = enter
    Promise.allSettled(['/street.webp','/media/logos.webp'].map(src=>{
      const image = new Image()
      image.src = src
      return image.decode()
    })).then(enter)
    scene.addEventListener('pointerdown',e=>{
      scene.querySelectorAll('.selected').forEach(el=>el.classList.remove('selected'))
      if(e.pointerType==='touch') e.target.closest('.lot')?.classList.add('selected')
    })
    const plane = `<svg class="plane" viewBox="0 0 172 100" aria-hidden="true">
      <path class="trail" d="M3 94Q94 51 63 42C36 37 60 94 129 26" fill="none" stroke="#9b7c78" stroke-dasharray="4 4"/>
      <g><path fill="#f78255" d="M112 20L166 3 144 39 133 26Z"/><path fill="#cc4529" d="M166 3L133 26 129 39 126 24Z"/><path fill="#923326" d="M129 39L133 26 139 32Z"/></g></svg>`
    hero.insertAdjacentHTML('beforeend',plane)
    get('.ctas-row').insertAdjacentHTML('beforeend','<div class="papers" aria-hidden="true"><b>✓</b><b>CV</b></div>')
    // Keep the action and street together on phones. Restore the original
    // nodes on wider screens so counters and videos keep their state.
    const compact = matchMedia('(max-width: 800px)')
    const backers = get('.backers')
    const grid = get('.hero-grid')
    const proof = get('.hero-proof')
    const note = get('.estimated')
    const rating = get('.rated')
    const intro = document.createElement('div')
    intro.className = 'street-intro'
    function layoutHero() {
      if (compact.matches) {
        hero.prepend(intro)
        intro.append(rating, grid, scene, get('.plane'))
        hero.append(proof, stats, note, phones, backers)
      } else if (intro.isConnected) {
        hero.prepend(scene, backers, grid, get('.plane'))
        backers.append(rating)
        grid.append(phones)
        get('.hero-copy').append(proof, stats, note)
        intro.remove()
      }
      playPreviews()
    }
    layoutHero()
    compact.addEventListener('change', layoutHero)
  }
  get('#love .sec-head').insertAdjacentHTML('afterbegin','<div class="mail" aria-hidden="true"><div><img src="/logo.webp" alt=""></div></div>')
  const reveals = new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if(!isIntersecting) return
      target.classList.add('arrived')
      reveals.unobserve(target)
    })
  },{threshold:.08})
  document.querySelectorAll('.lc,.comparison h2,.letters header,.letters p,.fd-copy li,.surface .app-icon,.tm-item,.mail,.surface,.sf-ask-chips a,.fd-win,.fd-copy,.sec-head h2,.offer h2,.plan,.sf-cols nav').forEach(el=>{
    el.classList.add('reveal')
    reveals.observe(el)
  })
  const stamps = ['AirBnB','Duolingo','Notion','Figma','Stripe','Linear','Lovable','OpenAI','Pinterest','Perplexity','Replit','Supabase']
  const colors = ['#fae4cb','#f8bf54','#692c30','#feb69e','#dd5639','#5636ac']
  placed.insertAdjacentHTML('beforeend','<div class="post"><div>'+[...stamps,...stamps].map((name,i)=>
    `<div class="stamp" style="--paper:${colors[i%6]};--type:${[2,4,5].includes(i%6)?'white':'#351d19'}"><div>${logo(name)}${name}</div></div>`).join('')+'</div></div>')
  get('#logo-grid').remove()
  const choices=[
    ['Job boards',['linkedin-premium','indeed','wellfound'],'Browse listings and filter by location.','Keep track of applications across different sites.'],
    ['ChatGPT',['chatgpt'],'Draft a cover letter or improve a résumé.','Bring the job description and review the edits yourself.'],
    ['Iris',['iris'],'See roles matched to your experience.','Swipe to apply and track replies in one place.']
  ]
  get('.webx').insertAdjacentHTML('afterend',`
    <section class="choices"><h2 class="title">How does Iris compare?</h2>
    <div class="choice-grid">${choices.map(([name,brands,one,two])=>`
      <article><div class="choice-art"><div>${brands.map(id=>`<a data-tool="${id}" href="${id==='iris'?'/app/sign-up':id==='chatgpt'?'https://chatgpt.com/':'/alternatives/'+id+'/'}"></a>`).join('')}</div></div>
      <h3>${name}</h3><p>${one}</p><p>${two}</p></article>`).join('')}</div>
    <a class="pill" href="/app/sign-up">Try Iris ↗</a></section>`)
  document.querySelectorAll('.choice-grid article,.choice-grid p').forEach(el=>{el.classList.add('reveal');reveals.observe(el)})
  placed.querySelector('p').textContent='A few of the teams where Iris users have landed roles.'
  const globe='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/></svg>'
  const chat='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 17a10 10 0 1 1 4 4l-6 1z"/><path d="M8 8q1 7 8 8" stroke-width="3" stroke-linecap="round"/></svg>'
  document.querySelectorAll('.surface').forEach((el,i)=>el.insertAdjacentHTML('afterbegin','<div class="app-icon">'+[APPLE_SVG,PLAY_SVG,globe,chat][i]+'</div>'))
  get('.fd-copy').insertAdjacentHTML('afterbegin','<div class="letter-art" aria-hidden="true"><i>♥</i></div><h3>Your résumé goes in.<br>A complete form comes out.</h3>')
  get('.fd-copy .lede').textContent='Iris uses your profile to fill in the details, choose the right résumé and answer screening questions.'
  get('.faq').closest('section').querySelector('h2').innerHTML='Questions about <em>Iris?</em>'
  get('.faq').closest('section').id = 'faq'
  get('.sf-cols nav').insertAdjacentHTML('beforeend','<a href="#faq">FAQ</a>')
})()
;(() => {
  document.querySelectorAll('.sf-cols nav[aria-label="Jobs by city"] a').forEach(link=>{
    const city = link.pathname.split('/')[1]
    link.insertAdjacentHTML('afterbegin','<i class="city" style="background-image:url(/media/city/'+city+'.jpg)"></i>')
  })
})()// The two ribbons share one clock so labels stay on their moving backgrounds.
;(() => {
  const flow = document.createElement('section')
  flow.className = 'job-flow'
  flow.setAttribute('aria-label','Illustration of Iris matching jobs and preparing applications')
  flow.innerHTML = `
    <svg aria-hidden="true" width="100%" height="100%">
      <path id="role-line" fill="none" stroke="none"/>
      <path id="task-line" fill="none" stroke="#171717" stroke-width="34"/>
      <g></g>
    </svg>
    <div class="flow-core"><img src="/logo.webp" alt="">Iris</div>
    <span class="flow-status"></span>
    <button type="button"></button>`
  document.querySelector('.hero-first, #shared-role').after(flow)
  const incoming = flow.querySelector('#role-line')
  const outgoing = flow.querySelector('#task-line')
  const status = flow.querySelector('span')
  const button = flow.querySelector('button')
  const tasks = ['Matched a role','Checked your skills','Tailored your résumé','Filled the form','Tracked your application']
  const roles = ['Product Analyst · ₹18–24 LPA','Data Scientist · ₹28–36 LPA','Backend Engineer · ₹30–42 LPA','Product Designer · ₹15–22 LPA']
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = reduce.matches, visible = false, frame, last, travel = 0, labels = []
  function render(){
    const step = Math.floor(travel/282)
    const shift = travel%282

    for(const {node,index,items,card} of labels){
      if(card)card.setAttribute('stroke-dashoffset',-index*282-shift)
      node.setAttribute('startOffset',index*282+115+shift)
      const value = items[((index-step)%items.length+items.length)%items.length]
      if(node.textContent!==value) node.textContent=value
    }
    const message = '✓  '+tasks[step%tasks.length]
    if(status.textContent!==message){
      status.textContent=message
      if(!paused) status.animate([{opacity:0,transform:'translate(-50%,8px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:280})
    }
  }
  function layout(){
    const w=flow.clientWidth, c=w/2, y=flow.clientHeight*.33
    incoming.setAttribute('d',w>=960 ?
      `M-180 280 C0 100 ${c-380} 60 ${c-255} 184 C${c-125} 310 ${c-525} 270 ${c-320} 132 Q${c-245} ${y} ${c} ${y}` :
      `M-280 130 C-115 35 95 170 26 188 S-50 ${y} ${c} ${y}`)
    outgoing.setAttribute('d',`M${c} ${y} C${c*1.52} ${y} ${w-100} 195 ${w+240} 165`)
    const group=flow.querySelector('g')
    group.replaceChildren()
    labels=[]
    for(const line of [incoming,outgoing]){
      const items=line===incoming?roles:tasks.map(task=>'✦   '+task)
      for(let index=-1;index<=Math.ceil(line.getTotalLength()/282);index++){
        const text=document.createElementNS(line.namespaceURI,'text')
        const node=document.createElementNS(line.namespaceURI,'textPath')
        node.setAttribute('href','#'+line.id)
        text.setAttribute('text-anchor','middle')
        text.setAttribute('dy','5')
        text.setAttribute('fill',line===incoming?'#171717':'white')
        text.append(node)
        group.append(text)
        let card
        if(line===incoming){
          card=line.cloneNode()
          card.removeAttribute('id')
          card.setAttribute('stroke','white')
          card.setAttribute('stroke-width','34')
          card.setAttribute('stroke-linecap','round')
          card.setAttribute('stroke-dasharray','230 10000')
          text.before(card)
        }
        labels.push({node,index,items,card})
      }
    }
    render()
  }
  function tick(now){
    travel+=Math.min(now-last,60)*.102
    last=now
    render()
    frame=requestAnimationFrame(tick)
  }
  function sync(){
    cancelAnimationFrame(frame)
    button.textContent=paused?'▶':'Ⅱ'
    button.setAttribute('aria-label',(paused?'Play':'Pause')+' job animation')
    if(visible&&!paused){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  button.onclick=()=>{paused=!paused;sync()}
  reduce.onchange=()=>{paused=reduce.matches;sync()}
  new ResizeObserver(layout).observe(flow)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(flow)
})()

;(() => {
  const steps = [
    ['logo.webp','Find a product analyst role'],
    ['media/ats/greenhouse.png','Check the job requirements'],
    ['logo.webp','Tailor your résumé'],
    ['media/ats/greenhouse.png','Fill the application'],
    ['logo.webp','Save the submission receipt'],
    ['gmail','Track the recruiter’s reply']
  ]
  document.querySelector('.comparison').insertAdjacentHTML('beforebegin',`
    <section class="work-scene" aria-label="Example application walkthrough">
      <div class="work-inner">
        <div class="overline">Application demo</div>
        <h2>One application.<br><em>Six steps with Iris.</em></h2>
        <div class="work-actions"><span></span><button>Replay ↻</button></div>
        <div class="work-board">
          ${steps.map(([icon,label])=>`<div class="work-step">
            ${icon==='gmail'?'<svg aria-hidden="true"><use href="#lg-gmail"/></svg>':'<img alt="" src="/'+icon+'">'}
            ${label}<b></b></div>`).join('')}
          <div class="iris-pointer" aria-hidden="true">Iris</div>
        </div>
      </div>
    </section>`)
  const dark=document.createElement('div')
  dark.className='application-tour'
  const walkthrough=document.querySelector('.work-scene')
  walkthrough.before(dark)
  dark.append(walkthrough,document.querySelector('.comparison'))
  const board=document.querySelector('.work-board')
  const pointer=board.lastElementChild
  const count=document.querySelector('.work-actions span')
  const control=document.querySelector('.work-actions button')
  const rows=[...board.querySelectorAll('.work-step')]
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const scene=board.closest('.work-scene')
  const panel=board.parentElement
  let timer, phase=0, playing=false, manual=false
  function paint(){
    const done=Math.floor(phase/2)
    count.style.setProperty('--progress',100*done/rows.length+'%')
    count.textContent=done+' of '+rows.length+' complete'
    rows.forEach((row,i)=>{
      row.classList.toggle('shown',phase>i*2)
      row.classList.toggle('done',done>i)
      row.querySelector('b').textContent=done>i?'✓ Done':'Working'
    })
    const target=rows[Math.max(0,Math.ceil(phase/2)-1)]
    pointer.style.left=(phase?target.offsetLeft+target.offsetWidth-48:board.clientWidth/2)+'px'
    pointer.style.top=(phase?target.offsetTop+target.offsetHeight/2:board.clientHeight/2)+'px'
    pointer.hidden=done===rows.length
    control.textContent=done===rows.length?'Replay ↻':playing?'Pause Ⅱ':'Play ▶'
  }
  function run(){
    clearTimeout(timer)
    if(phase===rows.length*2)playing=false
    paint()
    if(playing)timer=setTimeout(()=>{phase++;run()},phase%2?680:390)
  }
  control.onclick=()=>{
    manual=true
    if(phase===rows.length*2)phase=0
    playing=!playing
    run()
  }
  // Let the native scrollbar drive the walkthrough. Play and replay take over
  // from the current step, including on screens too short for a sticky panel.
  function followScroll(){
    if(manual||motion.matches)return
    const rect=scene.getBoundingClientRect()
    const travel=rect.height-innerHeight
    if(travel<=0){
      if(rect.top<innerHeight*.6 && rect.bottom>0){
        manual=true
        playing=true
        run()
      }
      return
    }
    const next=Math.min(rows.length*2,Math.max(0,Math.floor(14*(-rect.top/travel)+1)))
    if(phase!==next){phase=next;paint()}
  }
  function fit(){
    const pin=!motion.matches&&board.offsetHeight+panel.querySelector("h2").offsetHeight+140<innerHeight
    scene.classList.toggle('pin-steps',pin)
    if(motion.matches)phase=rows.length*2
    paint()
    followScroll()
  }
  new ResizeObserver(fit).observe(panel)
  addEventListener('resize',fit)
  addEventListener('scroll',followScroll,{passive:true})
  fit()

  const routes=[
    ['M0 228 C180 -36 670 -36 850 228','Iris',''],
    ['M0 228 Q85 130 200 155 C270 170 219 81 200 134 S350 146 420 146 S545 170 605 151 C655 127 592 96 599 144 S730 102 850 228','Job boards','Search'],
    ['M0 228 Q100 291 141 275 C205 242 120 212 141 263 S360 270 450 270 S631 312 680 274 C721 237 658 216 674 263 S780 257 850 228','Writing tools','Rewrite'],
    ['M0 228 Q85 365 178 389 C263 409 188 296 176 360 S380 432 425 432 S623 425 670 391 C721 356 643 334 659 374 S790 352 850 228','By hand','Apply']
  ]
  document.querySelector('#faq').insertAdjacentHTML('beforebegin',`
    <section class="journey">
      <div class="overline">Your job search</div>
      <h2 class="title">How do you get from a match<br>to <em>an interview?</em></h2>
      <div class="map-stage">
        <div class="map-you"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="15" r="8"/><path d="M5 40C6 18 38 18 39 40"/></svg>You</div>
        <div class="map-paths">
          <svg viewBox="0 0 850 456" preserveAspectRatio="none" aria-hidden="true">
          <g>${routes.map(([path],i)=>`<path d="${path}" pathLength="1" class="route-${i}"/><circle r="5" fill="${i?'#a49c92':'#171717'}"/>`).join('')}</g>
          </svg>
          ${routes.map(([,name,task],i)=>`<div class="route-name">${i?task+' · '+name:'<img src="/logo.webp" alt="">Iris'}</div>`).join('')}
        </div>
        <div class="map-invite"><b>✓ Interview invite</b><span><svg aria-hidden="true"><use href="#lg-gmail"/></svg>Thu, 10 AM</span></div>
      </div>
    </section>`)
  const map=document.querySelector('.map-stage')
  const svg=map.querySelector('.map-paths svg')
  const lines=[...svg.querySelectorAll('path')].map(path=>({path,dot:path.nextElementSibling,length:path.getTotalLength()}))
  const narrow=matchMedia('(max-width:700px)')
  function orient(){
    svg.setAttribute('viewBox',narrow.matches?'0 0 456 850':'0 0 850 456')
    svg.querySelector('g').setAttribute('transform',narrow.matches?'matrix(0 1 1 0 0 0)':'translate(0 0)')
  }
  narrow.addEventListener('change',orient)
  orient()
  function trace(){
    const box=map.getBoundingClientRect()
    const progress=(innerHeight-box.top)/(Math.min(innerHeight,box.height)*.87)
    lines.forEach(({path,dot,length},i)=>{
      const amount=motion.matches?1:Math.min(1,Math.max(0,progress*(1.18-i*.085)))
      path.style.strokeDashoffset=1-amount
      const tip=path.getPointAtLength(length*amount)
      dot.setAttribute('cx',tip.x)
      dot.setAttribute('cy',tip.y)
    })
    map.classList.toggle('drawing',motion.matches||progress>=.84)
  }
  addEventListener('scroll',trace,{passive:true})
  addEventListener('resize',trace)
  trace()
  motion.addEventListener('change',()=>{
    clearTimeout(timer)
    playing=manual=false
    fit()
    trace()
  })
})()

// Keep the delayed notification request out of the way of the product tour.
;(() => {
  const observer = new MutationObserver(() => {
    const prompt = document.getElementById('iris-notify')
    const finder = document.querySelector('.job-flow')
    if(prompt && finder){
      observer.disconnect()
      finder.after(prompt)
    }
  })
  observer.observe(document.body,{childList:true})
  setTimeout(()=>observer.disconnect(),60000)
})()

}
