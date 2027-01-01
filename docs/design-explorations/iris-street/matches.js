(() => {
  const $ = s => document.querySelector(s)
  const escape = value => String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
  const cache = fetch('/openings.json').then(r=>r.json()).catch(()=>[])
  $('.live-strip').insertAdjacentHTML('beforebegin',`
    <section class="finder" id="find-roles">
      <h2 class="title">Which jobs <em>fit you?</em></h2>
      <p>Find your public profile or choose a résumé to match roles by title, skills and location.</p>
      <form class="lookup"><span aria-hidden="true">in</span>
        <input aria-label="LinkedIn link or your name" placeholder="LinkedIn link or your name" type="search" required maxlength="180" autocomplete="off">
        <button>Search</button></form>
      <div class="upload">or <button><b>PDF</b> Upload your résumé</button><input type="file" accept=".pdf,.docx,.txt" hidden></div>
      <div id="suggest" aria-live="polite"></div><small>PDF, DOCX or TXT · Up to 10 MB · Résumés stay on this device</small>
    </section>`)

  document.body.insertAdjacentHTML('beforeend',`<dialog class="matches" aria-label="Iris job search" data-lenis-prevent>
    <header><a class="nav-brand" href="#hero"><img src="/logo.webp" alt="">Iris</a><button>← New search</button></header>
    <div class="match-body" aria-live="polite"></div></dialog>`)
  const dialog=$('.matches'), body=$('.match-body'), field=$('.lookup input'), suggest=$('#suggest'), file=$('.upload input')
  let sequence=0
  const request = async(url,opts={})=>{
    const r=await fetch(url,{...opts,signal:AbortSignal.timeout(4200)})
    if(!r.ok) throw Error()
    return r.json()
  }
  function close(){sequence++;dialog.close();suggest.replaceChildren();field.focus()}
  $('.matches header button').onclick=close
  $('.matches header a').onclick=close
  dialog.oncancel=close
  field.oninput=()=>{sequence++;suggest.replaceChildren()}
  function loading(label,source){
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    body.innerHTML=`<div class="reading"><div><img src="/logo.webp" alt=""></div><small>${escape(label)}</small><h2>Finding roles for you</h2><p>${escape(source)}</p></div>`
  }
  const fields = [
    ['product manager','product management|product strategy|product owner|founder|roadmap|product manager'],
    ['frontend','front end|front-end|frontend|react|vue|angular|css|typescript'],
    ['backend','back end|back-end|backend|node.js|django|spring boot|microservices'],
    ['machine learning','deep learning|machine learning|pytorch|tensorflow|llm|nlp'],
    ['data scientist','data scientist|data science|statistical modeling'],
    ['data analyst','analyst|analytics|tableau|power bi|excel|sql'],
    ['design','ux|ui|designer|design|figma|typography|wireframe'],
    ['devops','devops|kubernetes|terraform|site reliability|sre'],
    ['security','cybersecurity|security|infosec'],
    ['software engineer','software engineer|software developer|programming|python|java|javascript|golang|developer|computer science'],
    ['marketing','marketing|seo|social media|growth|brand manager'],
    ['sales','sales|business development|account executive|salesforce'],
    ['customer success','customer success|customer support|customer service'],
    ['finance','finance|financial|accountant|accounting|audit|banking'],
    ['operations','operations|logistics|supply chain|warehouse'],
    ['recruiter','recruitment|recruiter|talent acquisition|human resources|hr'],
    ['consultant','consultant|consulting'],['nurse','nursing|nurse|healthcare'],
    ['legal','legal|attorney|lawyer|counsel'],['content','writer|copywriter|content|editor'],
    ['teacher','teacher|teaching|education'],['mechanical','mechanical|manufacturing'],
    ['intern','internship|intern|student|graduate']
  ]
  function rank(text,rows){
    const input=text.toLowerCase()
    const roles=fields.map(([role,pattern])=>{
      const hits=input.match(new RegExp('\\b(?:'+pattern+')\\b','g'))||[]
      return {role,weight:hits.length+new Set(hits).size+(input.startsWith(role)?6:0)}
    }).filter(x=>x.weight).sort((a,b)=>b.weight-a.weight)
    return {roles}
  }
  async function results(text,source,first='',warning='',specific=false,override=null){
    const id=++sequence
    loading('Matching roles',source)
    const rows=await cache
    if(sequence!==id)return
    const {roles}=rank(text,rows)
    const profile=override||IrisFeed.extract(text,roles[0]?.role||'')
    if(specific&&!override)profile.title=text.slice(0,60)
    const scored=IrisFeed.rank(text,rows,profile)
    const query=profile.title
    const level=({internship:'intern',entry_level:'entry',senior:'experienced',expert:'experienced'})[profile.level]||''
    const fetchJobs=(q,loc,level='')=>request('/api/jobs?'+new URLSearchParams({q,loc,level})).then(d=>d.jobs||[]).catch(()=>[])
    const live=(async()=>{
      const city=profile.location
      const short=query.replace(/ (developer|engineer)$/i,'')
      const groups=await Promise.all([fetchJobs(query,city,level),
        ...(city||level?[fetchJobs(short||query,city==='Bangalore'?'Bengaluru':city)]:[]),
        ...(city?[fetchJobs(query,'')]:[])])
      return {jobs:groups.flat()}
    })()
    let edited=false
    const saved=new Map()
    function render(list,fresh){
      if(sequence!==id)return
      const shown=list.slice(0,8), hits=shown.filter(x=>x.score).length
      const local=shown.filter(x=>x.score&&x.local).length
      body.innerHTML=`<div class="match-main">
        <div class="match-head"><div><h2>${first?escape(first)+', ':''}${hits?hits+' role'+(hits===1?'':'s')+' match your background':'Roles to explore'}</h2>
        <p>${escape(warning||source)} ${fresh?'Updated with Iris listings.':'From a saved Iris feed. Openings may change.'}</p></div><img src="/street.webp" alt=""></div>
        <form class="refine"><label>Target role<input aria-label="Job title or skills" placeholder="Job title" maxlength="60" value="${escape(profile.title)}"></label>
        <label>Location<input placeholder="City or country" maxlength="40" value="${escape(profile.location)}"></label>
        <label>Experience<select>${Object.entries({'':'Any level',internship:'Internship',entry_level:'Entry level',junior:'Junior',mid:'Mid-level',senior:'Senior',expert:'Expert'}).map(([k,v])=>'<option value="'+k+'" '+(profile.level===k?'selected':'')+'>'+v+'</option>').join('')}</select></label><button>Update</button></form>
        <p class="context">${profile.location?local+' matches in '+escape(profile.location)+'. Other locations are shown when local results run out.':'Set a location to put nearby roles first.'}</p>
        <div class="match-grid"><section><header><strong id="saved"></strong><button id="all">Select all</button></header><div id="jobs"></div></section>
        <aside><h3>Your shortlist</h3><p>Open a role to see the requirements and decide whether to apply.</p>
        <div id="picks"></div><button id="review">Review selected jobs →</button>
        <small>Selections stay in this window. No applications are sent.</small><a href="https://irisjobs.live/jobs/" target="_blank" rel="noopener">Browse all jobs ↗</a></aside></div></div>`
      const url=j=>'https://irisjobs.live/app/jobs/'+encodeURIComponent(j.id)
      const anchor=j=>`<a href="${url(j)}" target="_blank" rel="noopener">${escape(j.title)} ↗</a>`
      const card=({j,reason,score},i)=>`<article><div class="job-top"><b>${escape(j.company.slice(0,1))}</b><div>${anchor(j)}<p>${escape(j.company)} · ${escape(j.location||'Location open')}</p></div>
        <button data-shortlist="${i}">Select</button></div><p>${score&&reason.length?'Matched on '+escape(reason.join(', ')):'Suggested opening'}</p>
        <details><summary>Details</summary>${escape([j.type,j.experience,j.salary,...(j.skills||[])].filter(Boolean).join(' · ')||'See the full listing for details.')}</details></article>`
      $('#jobs').innerHTML=shown.map(card).join('')
      let review=false
      function sync(){
        $('#saved').textContent=saved.size+' of '+shown.length+' selected'
        $('#all').textContent=saved.size===shown.length?'Clear all':'Select all'
        $('#review').disabled=!saved.size
        if(!saved.size)review=false
        $('#review').textContent=review?'Show all roles':'Review selected jobs →'
        $('#picks').innerHTML=[...saved.values()].map(anchor).join('')
        $('#jobs').querySelectorAll('[data-shortlist]').forEach((b,i)=>{
          const active=saved.has(shown[i].j.id)
          b.textContent=active?'✓ Selected':'Select'
          b.setAttribute('aria-pressed',active)
          b.closest('article').hidden=review&&!active
        })
      }
      $('#jobs').onclick=e=>{
        const b=e.target.closest('[data-shortlist]')
        if(!b)return
        const job=shown[+b.dataset.shortlist].j
        if(saved.has(job.id))saved.delete(job.id);else saved.set(job.id,job)
        sync()
      }
      $('#all').onclick=()=>{if(saved.size===shown.length)saved.clear();else shown.forEach(({j})=>saved.set(j.id,j));sync()}
      $('#review').onclick=()=>{review=!review;sync();dialog.scrollTop=0}
      $('.refine').oninput=()=>{edited=true}
      $('.refine').onsubmit=e=>{
        e.preventDefault()
        const [title,location,level]=e.target.elements
        results(text,'Updated preferences.',first,'',false,{title:title.value.trim(),location:location.value.trim(),level:level.value})
      }
      sync()
    }
    await new Promise(resolve=>setTimeout(resolve,360))
    if(id!==sequence)return
    if(rows.length)render(scored,false)
    const {jobs}=await live
    if(id!==sequence||saved.size||dialog.contains(document.activeElement)&&document.activeElement.closest('.match-grid,.refine')||edited||$('#jobs details[open]')||dialog.scrollTop>10)return
    if(jobs.length){
      const merged=[...new Map([...jobs,...rows.filter(row=>!jobs.some(j=>j.id===row.id))].map(j=>[j.id,j])).values()]
      render(IrisFeed.rank(text,merged,profile),true)
    }else if(!rows.length)body.innerHTML='<h2>Explore roles</h2>'+fields.slice(0,8).map(([r])=>'<p><a href="https://irisjobs.live/jobs/?q='+encodeURIComponent(r)+'">'+r+' ↗</a></p>').join('')
  }
  let debounce
  field.addEventListener('input',()=>{
    clearTimeout(debounce)
    const q=field.value.trim()
    if(q.length>=4 && /\s/.test(q)&&!q.includes('/')&&!q.includes('@')&&!rank(q,[]).roles.length)
      debounce=setTimeout(()=>lookup(true),500)
  })
  $('.lookup').onsubmit=e=>{e.preventDefault();clearTimeout(debounce);lookup(false)}
  async function lookup(typing){
    const q=field.value.trim()
    if(!q)return
    const id=++sequence
    if(rank(q,[]).roles.length && !q.includes('/') && !q.includes('@')){
      suggest.replaceChildren()
      return results(q,'Based on your search.', '', '', true)
    }
    suggest.innerHTML='<p>Looking for public profiles…</p>'
    const profiles=await request('/profiles',{method:'POST',body:q}).catch(()=>[])
    if(id!==sequence)return
    suggest.replaceChildren()
    const general=()=>results('',q,'','No confirmed profile. These are general openings. Add a title or skills below.')
    if(!profiles.length){
      if(!typing)return general()
      suggest.innerHTML='<p>No public match found. Add a company or school, paste your profile link or upload your résumé.</p><a target="_blank" rel="noopener" href="https://www.linkedin.com/search/results/people/?keywords='+encodeURIComponent(q)+'">Find your profile on LinkedIn ↗</a>'
      return
    }
    const choose=p=>results(p.headline+' '+p.summary,p.source+' · '+p.name+'.',p.name.split(' ')[0])
    if(profiles.length===1 && /linkedin\.com\/in\//i.test(q))return choose(profiles[0])
    suggest.innerHTML='<div><strong>Select your LinkedIn profile</strong><button>Not listed?</button></div>'+profiles.map((p,i)=>`<button data-profile="${i}"><b>${p.source==='Iris About page'?'<img src="/media/founder/aditya-full.webp" alt="">':escape(p.name[0])}</b><span><strong>${escape(p.name)}</strong>${escape(p.headline)}<small>${escape(p.source)} · ${escape(p.url.replace('https://www.',''))}</small></span>›</button>`).join('')+'<small>Try adding your company or school to your name.</small>'
    $('#suggest div button').onclick=general
    suggest.querySelectorAll('[data-profile]').forEach((b,i)=>b.onclick=()=>choose(profiles[i]))
  }
  $('.upload button').onclick=()=>file.click()
  file.onchange=async()=>{
    clearTimeout(debounce)
    suggest.replaceChildren()
    const doc=file.files[0]
    if(!doc)return
    file.value=''
    const id=++sequence
    loading('Reading your résumé on this device',doc.name)
    try{
      if(doc.size>10*1024**2)throw Error()
      let text=''
      if(/\.pdf$/i.test(doc.name)){
        const pdf=await import('/pdf.min.mjs')
        pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
        const task=pdf.getDocument({data:await doc.arrayBuffer(),isEvalSupported:false})
        try{
          const document=await task.promise
          for(let n=1;n<=Math.min(12,document.numPages);n++){
            const page=await document.getPage(n)
            text+=' '+(await page.getTextContent()).items.map(item=>item.str+(item.hasEOL?'\n':'')).join(' ')
          }
        }finally{await task.destroy()}
      }else if(/\.docx$/i.test(doc.name)){
        if(!window.mammoth)await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='/mammoth.js';s.onload=ok;s.onerror=fail;document.head.append(s)})
        text=(await window.mammoth.extractRawText({arrayBuffer:await doc.arrayBuffer()})).value
      }else if(/\.txt$/i.test(doc.name))text=await doc.text()
      if(!text.trim())throw Error()
      if(id===sequence)results(text.slice(0,60000),'Based on your résumé.')
    }catch{
      if(id===sequence)results('',doc.name,'','Couldn’t extract text. Try a text-based PDF, DOCX or TXT under 10 MB. Here are general openings.')
    }
  }
})()
