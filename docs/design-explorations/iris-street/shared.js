;(() => {
  const stage=document.querySelector('.sf-stage')
  if(!stage)return
  const charm=stage.querySelector('.sf-charm')
  const string=stage.querySelector('.sf-string')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let x=0,y=0,vx=24,vy=0,drag=false,frame,last=0
  const rest=()=>string.offsetHeight+charm.offsetHeight/2
  const draw=()=>{
    const dy=rest()+y
    const angle=Math.atan2(-x,dy)
    string.style.transform='rotate('+angle+'rad) scaleY('+Math.max(0,(Math.hypot(x,dy)-charm.offsetWidth*.42)/string.offsetHeight)+')'
    charm.style.transformOrigin='center'
    charm.style.transform='translate('+x+'px,'+y+'px) rotate('+angle+'rad)'
    stage.style.setProperty('--light',(50+100*x/stage.clientWidth)+'%')
    stage.style.setProperty('--shadow',-x*.065+'%')
    stage.style.setProperty('--halo',dy+'px')
  }
  function tick(now){
    const dt=Math.min(.032,(now-last)/1000)
    last=now
    if(!drag&&!reduced.matches){
      vx+=(-15*x-2.6*vx+105*Math.sin(now/870))*dt
      vy+=(-45*y-5*vy)*dt
      x+=vx*dt;y+=vy*dt
      draw()
    }
    frame=requestAnimationFrame(tick)
  }
  new IntersectionObserver(([entry])=>{
    cancelAnimationFrame(frame)
    if(entry.isIntersecting)frame=requestAnimationFrame(tick)
  }).observe(stage)
  charm.onpointerdown=e=>{e.preventDefault();charm.setPointerCapture(e.pointerId);drag=true;vx=vy=0}
  charm.onpointermove=e=>{
    if(!drag)return
    const rect=stage.getBoundingClientRect()
    const reach=(rect.width-charm.offsetWidth)/2
    x=Math.max(-reach,Math.min(reach,e.clientX-rect.left-rect.width/2))
    y=e.clientY-rect.top-rest()-4
    draw()
  }
  charm.onlostpointercapture=()=>{drag=false;if(reduced.matches){x=y=0;draw()}}
  charm.onpointerenter=()=>{if(!drag&&!reduced.matches)vx+=120}
})()

;(() => {
  const mobile = matchMedia('(max-width:700px)')
  const groups = [...document.querySelectorAll('.sf-cols nav h3')]
  function footerLayout(){
    for(const title of groups){
      const label = title.textContent
      if(!mobile.matches){
        title.textContent = label
        continue
      }
      const toggle = document.createElement('button')
      toggle.type = 'button'
      toggle.textContent = label
      toggle.setAttribute('aria-expanded','false')
      toggle.onclick = () => toggle.setAttribute('aria-expanded',toggle.getAttribute('aria-expanded') !== 'true')
      title.replaceChildren(toggle)
    }
  }
  mobile.addEventListener('change',footerLayout)
  footerLayout()
})()

;(() => {
  const tools={
    'linkedin-premium':['LinkedIn','linkedin.com'],naukri:['Naukri','naukri.com'],indeed:['Indeed','indeed.com'],wellfound:['Wellfound','wellfound.com'],
    'yc-work-at-a-startup':['Y Combinator','ycombinator.com'],cutshort:['Cutshort','cutshort.io'],internshala:['Internshala','internshala.com'],instahyre:['Instahyre','instahyre.com'],
    lazyapply:['LazyApply','lazyapply.com'],simplify:['Simplify','simplify.jobs'],jobright:['Jobright','jobright.ai'],teal:['Teal','tealhq.com'],aiapply:['AIApply','aiapply.co'],jobcopilot:['JobCopilot','jobcopilot.com'],apollo:['Apollo','apollo.io'],'hunter-io':['Hunter.io','hunter.io'],
    iris:['Iris','/logo.webp'],chatgpt:['ChatGPT','/media/llm/chatgpt.png']
  }
  document.querySelectorAll('.sf-cols a[href*="/alternatives/"],a[data-tool]').forEach(link=>{
    const id=link.dataset.tool||link.pathname.split('/')[2]
    if(!tools[id])return
    const [name,domain]=tools[id]
    const img=new Image()
    img.alt=link.dataset.tool?name:''
    img.className='tool-icon'
    img.src=domain.startsWith('/')?domain:'https://www.google.com/s2/favicons?sz=128&domain='+domain
    img.referrerPolicy='no-referrer'
    img.onerror=()=>{img.onerror=null;img.src='https://icons.duckduckgo.com/ip3/'+domain+'.ico'}
    link.prepend(img)
  })
})()
