export const useAuth = () => ({profile:{name:'Aditya Surana'},logout:async()=>{}})
export const useUnreadMail = () => 2
export const useCredits = () => ({left:24,noun:'applications'})
export const useSwipeCap = () => ({enabled:false})
export const useLiveCount = key => key==='jobs'?2056866:58817
export const useIsFreeUser = () => false
export const FirstApplyShow = () => null
export const EarnIntro = FirstApplyShow, AutoInstallSheet = FirstApplyShow, FreePlanCard = FirstApplyShow,
  LimitBanner = FirstApplyShow, trackFunnel = FirstApplyShow, applyVisaFit = FirstApplyShow,
  getDefaultJobLevelsFromExperience = FirstApplyShow, nearFromProfile = FirstApplyShow,
  readServerJobCache = FirstApplyShow, fetchJobsBatch = FirstApplyShow
export const companyLogoCandidates = () => []
export const ApplyFlip = ({children,phase}) => <div className={phase?'sending':''}>{children}</div>
export const APPLY_FLIP_LONG_MS=380, APPLY_OUT_MS=120
export const appliedMessage = company => company+' added to the demo tracker'
export const fetchJobById = async id=>({id})
export const applied = new Set()
export const useJobActions = () => ({hasCredits:true,apply:async ({id})=>{applied.add(id);return 'applied'}})
export const roles = [
  ['Figma','Product Designer','San Francisco','Hybrid','Design systems','Figma'],
  ['Stripe','Frontend Engineer','New York','Remote','React','TypeScript'],
  ['Linear','Product Engineer','London','Remote','GraphQL','React'],
  ['OpenAI','ML Engineer','San Francisco','On-site','Python','PyTorch'],
  ['Uber','Data Analyst','Bengaluru','Hybrid','SQL','Python'],
  ['Notion','Design Intern','New York','On-site','Figma','Prototyping'],
  ['Airtable','Product Manager','London','Hybrid','Analytics','Strategy'],
  ['Replit','Backend Engineer','Bengaluru','Remote','Go','Postgres']
].map(([company,title,city,mode,...skills],i)=>({id:String(i),company,title,location:city+' · '+mode,mode,skills,
  type:i===5?'Part-time':i===7?'Contract':'Full-time',experience:i===5?'Internship':i===4?'Entry level':'Experienced',ats:i%2?'Ashby':'Greenhouse'}))
export function results(url){
  const p = new URL(url,location.href).searchParams
  const matches=(k,s)=>s.toLowerCase().replaceAll('-','').includes((p.get(k)||'').toLowerCase().replaceAll('-',''))
  return roles.filter((r,i)=>!applied.has(r.id)&&matches('q',r.title+' '+r.company)&&matches('loc',r.location)&&matches('mode',r.mode)&&matches('level',r.experience)&&matches('type',r.type)&&(!p.has('days')||i<Number(p.get('days'))))
}

export {LIFETIME_PRICE,TOPUP} from '@web/lib/webPrices'
export const useRegion = () => ({data:'IN'})
export const useSubscription = () => ({data:null})
export const useLifetime = useSubscription, useWebPlan = useSubscription, useBillingProvider = useSubscription
export const webPlanUsable = () => false
export const webPeriodName = FirstApplyShow, webPlanName = FirstApplyShow
export async function startCheckout(){throw Error('Checkout is disabled in this preview.')}
export const cancelRazorpayPlan = startCheckout, confirmOneTime = startCheckout, openBillingPortal = startCheckout
export const getPlanDisplayName = ()=>'Free', freeSwipesPerCycle = ()=>10
export const refreshDailySwipesFromServer = async()=>{}, usePlansBanner = FirstApplyShow, setPromoCode = FirstApplyShow
export const ExitOffer = FirstApplyShow, CheckoutAbandonSurvey = FirstApplyShow
