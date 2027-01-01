import {lazy, Suspense} from 'react'
const Plans = lazy(() => import('@web/pages/plans/Plans'))
import {createRoot} from 'react-dom/client'
import {MemoryRouter, Routes, Route, Link, useLocation} from 'react-router-dom'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {ToastProvider} from '@web/ui/Toast'
import {AppShell} from '@web/layout/AppShell'
import BrowseJobs from '@web/pages/browse/BrowseJobs'
import {results, applied, roles} from './sample'
import '@web/styles/app.css'
import '@web/styles/onboarding.css'
import '@web/styles/pages.css'
import '@web/styles/premium.css'
import '@web/styles/sky.css'
import '@web/styles/earn.css';
import '@web/styles/street.css'
import './dashboard.css'

const client = new QueryClient()
window.fetch = async url => {
  if (typeof url==='string' && url.startsWith('/api/jobs?')) return Response.json({jobs:results(url),hasMore:false})
  throw Error('Offline preview')
}
function Secondary(){
  const path=useLocation().pathname
  const job=roles.find(r=>path==='/app/jobs/'+r.id)
  const inbox=path==='/app/inbox'
  const items=inbox?roles.slice(0,2):roles.filter(r=>applied.has(r.id))
  return <section className="page sample">
    <Link to="/app/home">← Browse jobs</Link>
    <h1>{job?.title || (inbox?'Inbox':path==='/app/applications'?'Applications':'Local preview')}</h1>
    {job?<article><h2>{job.company}</h2>{job.location} · {job.type}<p>{job.skills.join(' · ')}</p></article>:
    inbox||path==='/app/applications'? items.map(r=><article key={r.id}><h2>{r.company}</h2>{r.title} · {inbox?'Invitation to interview':'Added to preview'}</article>):
    <p>Explore Home, Jobs, Applications and Inbox in this preview.</p>}
  </section>
}
const observer=new MutationObserver(()=>{
  document.querySelectorAll('.bj-brand .logo:not([data-icon])').forEach(el=>{
    const idx=__LOGOS__.indexOf(el.nextElementSibling.querySelector('b').textContent)
    if(idx<0)return
    el.dataset.icon='true'
    el.style.backgroundPosition=(idx%16)*100/15+'% '+Math.floor(idx/16)*100/(Math.ceil(__LOGOS__.length/16)-1)+'%'
  })
})
observer.observe(document.body,{childList:true,subtree:true})
createRoot(document.querySelector('#root')).render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[location.search.includes('plans') ? '/app/plans?period=quarterly' : '/app/home']}><ToastProvider>
  <Routes><Route element={<AppShell/>}>
    <Route path="/app/plans" element={<Suspense><Plans/></Suspense>}/>
    <Route path="/app/home" element={<BrowseJobs/>}/>
    <Route path="/app/jobs" element={<BrowseJobs/>}/>
    <Route path="*" element={<Secondary/>}/>
  </Route></Routes>
</ToastProvider></MemoryRouter></QueryClientProvider>)
