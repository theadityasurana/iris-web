import {useState} from 'react'
import {SlidersHorizontal} from 'lucide-react'
export function Filters({children, count}){
  const [open,setOpen]=useState(false)
  return <div className={open?'show-filters':''}>
    <button className="filter-toggle" type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <SlidersHorizontal size={14}/> {open?'Hide filters':'Filters'} {count>0?'('+count+')':''}
    </button>
    {children}
  </div>
}
