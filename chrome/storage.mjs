import {validated,upcoming,normalizedName} from './core.mjs'
const keyOf=id=>'sg.v1.'+id
export async function savedPlans(){
  const raw=await chrome.storage.local.get(null)
  return Object.entries(raw).filter(([k])=>k.startsWith('sg.v1.')).map(([k,p])=>{
    if(k!==keyOf(p.id)) throw Error('A saved plan has an invalid ID.')
    return validated(p)
  })
}
export function checkChange(plan,previous,plans){
  const found=plans.find(p=>p.id===plan.id)
  if(JSON.stringify(found)!==JSON.stringify(previous))throw Error('This plan changed in another window. Close the editor and try again.')
  if(plans.some(p=>p.id!==plan.id&&normalizedName(p.name)===normalizedName(plan.name)))
    throw Error('This service is already saved. Edit it, or add a plan name to distinguish it.')
}
export async function commit(plan,previous,remove=false) {
  const clean=validated(plan)
  await navigator.locks.request('sg-plan-write',async()=>{
    checkChange(clean,previous,await savedPlans())
    if(remove)await chrome.storage.local.remove(keyOf(clean.id))
    else await chrome.storage.local.set({[keyOf(clean.id)]:clean})
  })
}
export function badgeCount(plans,now){
  return new Set(upcoming(plans,now).filter(e=>e.days<=3&&e.days>=0).map(e=>e.plan.id)).size
}
