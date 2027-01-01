// Run from the repository root with node docs/design-explorations/iris-street/dashboard/preview.mjs
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('.', import.meta.url))
const path = '/docs/design-explorations/iris-street/dashboard/'
const fixtures = new Set([
  '@/lib/subscription','@/lib/daily-swipes','@web/lib/plansBanner','@web/lib/promo',
  '@web/ui/ExitOffer','@web/ui/CheckoutAbandonSurvey','@web/auth/AuthProvider','@web/lib/queries','@web/lib/webBilling','@web/lib/funnel',
  '@web/pages/jobs/FirstApplyShow','@web/ui/EarnIntro','@web/ui/InstallSheet',
  '@web/ui/QueueUpsell','@web/lib/swipeCap','@web/lib/liveStats','@web/ui/LimitReached',
  '@web/pages/jobs/JobParts','@web/pages/jobs/useJobActions','@/lib/jobs',
  '@/lib/server-job-cache','@/lib/feed-home','@/lib/feed-policy','../jobs/visaFit'
])
const html = readFileSync('public/index.html','utf8')
const names = JSON.parse(html.match(/var LOGOS = .*?names: (\[.*?\])/)[1])
const server = await createServer({
  server:{host:'127.0.0.1',port:Number(process.env.PORT || 5181),strictPort:true},
  define:{'__LOGOS__':JSON.stringify(names)},
  plugins:[{
    name:'local-dashboard', enforce:'pre',
    resolveId(id){ if(fixtures.has(id.replace(process.cwd()+'/src/', '@web/').replace(process.cwd()+'/shared/', '@/'))) return dir+'sample.jsx' },
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        if(req.url.split('?')[0]==='/') req.url=path+'index.html'
        next()
      })
    }
  }]
})
await server.listen()
server.printUrls()
