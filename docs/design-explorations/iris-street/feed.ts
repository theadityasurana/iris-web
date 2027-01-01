import { computeMatchScore } from '@/lib/match-scoring'
import { parseNear } from '@/lib/feed-home'
import { shapeBatch } from '../../../src/pages/jobs/feedWalk'
import { levelsToExperienceEnums, buildRoleKeywords, getDefaultJobLevelsFromExperience, titleMatchesKeyword } from '@/lib/feed-policy'
import { CATEGORY_ROLES } from '@/constants/roles'
import { LOCATION_MAPPINGS } from '@/constants/location-mappings'

const titles = [...new Set([...Object.values(CATEGORY_ROLES).flat(), 'Software Engineer','Software Developer','Data Engineer','Frontend Developer','Backend Developer','Full Stack Developer','Product Designer','Marketing Manager','Account Executive','Product Analyst','Security Data Engineer','Business Analyst'])]
const norm = (s:string) => ' '+s.toLowerCase().replace(/[^a-z0-9+#]+/g,' ').trim()+' '
const cityNames=LOCATION_MAPPINGS.flatMap(c=>c.cities)
export function extract(text:string, fallback:string){
  const input=norm(text)
  const title=titles.filter(t=>input.includes(norm(t))).sort((a,b)=>input.indexOf(norm(a))-input.indexOf(norm(b))||b.length-a.length)[0]
  const header=text.slice(0,480)
  const near=parseNear([header])
  const city=cityNames.filter(c=>near.cities.includes(c.name.toLowerCase())).map(c=>({
    name:c.name,at:Math.min(...[c.name,...c.keywords].filter(k=>k.length>3&&norm(header).includes(norm(k))).map(k=>norm(header).indexOf(norm(k))))
  })).sort((a,b)=>a.at-b.at)[0]
  const location=city?.name||near.countries[0]||''
  const years=Number(text.match(/\b(\d{1,2})\+?\s*(?:years|yrs)\b/i)?.[1])
  const level=years>=10?'expert':years>=5?'senior':years>=3?'mid':years>=1?'junior':/\b(senior|lead|principal)\b/i.test(header)?'senior':/\b(fresher|graduate|entry level|student)\b/i.test(header)?'entry_level':/\bintern(ship)?\b/i.test(header)?'internship':''
  return {title:title||fallback,location,level}
}

export function rank(text:string,rows:any[],{title,location,level}){
  const near=parseNear([location])
  if(location&&!near.cities.length&&!near.countries.length) near.cities.push(location.toLowerCase())
  const input=norm(text)
  const skills=[...new Set<string>(rows.flatMap(j=>j.skills||[]))].filter(s=>s.length>1&&input.includes(norm(s)))
  const profile={desiredRoles:title?[title]:[],skills,location,preferredCities:near.cities,experienceLevel:level}
  const levels=getDefaultJobLevelsFromExperience(level)
  const base=title.replace(/ (engineer|developer)$/i,'')
  const keywords=title?[title,...buildRoleKeywords([title],0),...(/^(frontend|backend|full stack|devops|mobile)$/i.test(base)?[base]:[])]:[]
  const enums=levelsToExperienceEnums(levels)
  const jobs=rows.map(j=>{
    const loc=parseNear([j.location||''])
    if(location&&norm(j.location||'').includes(norm(location)))loc.cities.push(...near.cities)
    const job={...j,jobTitle:j.title,experienceLevel:j.experience,employmentType:j.type,locationType:/remote/i.test(j.location+' '+j.type)?'remote':'onsite',locCities:loc.cities,locCountries:loc.countries}
    const direct=!!title&&norm(j.title).includes(norm(title))
    const related=direct||keywords.some(k=>titleMatchesKeyword(j.title.toLowerCase(),k.toLowerCase()))
    const overlap=(j.skills||[]).filter(s=>skills.includes(s))
    const local=loc.cities.some(c=>near.cities.includes(c))
    const country=loc.countries.some(c=>near.countries.includes(c))
    const reason=[local?location:country?near.countries[0]:'',direct?title:related?'Related role':'',...overlap].filter(Boolean).slice(0,4)
    return {...job,j,reason,related,local,country,score:related||(!title&&overlap.length)?1:0,matchScore:computeMatchScore(profile as any,job)}
  })
  const selected=new Map()
  const add=(list:any[],useLevels:boolean)=>{
    const {batch}=shapeBatch(list.filter(j=>!useLevels||!enums.length||!j.experience||enums.includes(j.experience)),{rawJobs:list,levels:useLevels?levels:[],skipSanity:false,inHome:false,near,random:()=>0})
    for(const item of batch)if(!selected.has(item.id)) selected.set(item.id,item)
  }
  for(const pool of [jobs.filter(j=>j.related),jobs.filter(j=>!j.related&&j.reason.some(r=>skills.includes(r))),jobs]){
    for(const region of [pool.filter(j=>j.local),pool.filter(j=>j.country),pool]){
      add(region,true);add(region,false)
    }
  }
  return [...selected.values()]
}
