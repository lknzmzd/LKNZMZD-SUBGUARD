export const currencies = ['EUR','USD','GBP','PLN','AZN']
export const cycles = {weekly:52, monthly:12, quarterly:4, yearly:1}
export const DAY_MS = 86400000
export const dayNumber = iso => Date.parse(iso+'T00:00:00Z') / DAY_MS
export const plusDays = (iso,n) => new Date((dayNumber(iso)+n)*DAY_MS).toISOString().slice(0,10)
export function today(d=new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function validDate(iso) {
  return /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(iso) && Number.isFinite(dayNumber(iso)) && plusDays(iso,0)===iso
}
export function parseCents(value) {
  if(!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(String(value))) return null
  const [whole,fraction='']=String(value).split(/[.,]/)
  const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'))
  return amount>0 ? amount : null
}
export function safeName(s) {
  return typeof s==='string' && s.trim().length>0 && s.length<=70 &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>@]|https?:|(?:\d[ -]?){8}/i.test(s)
}
export function validated(raw) {
  const {id,name,kind,cycle,cents,unit,charge,end,cancel,before}=raw
  if(typeof id!=='string'||!/^[\w-]{1,60}$/.test(id)) throw Error('Invalid plan ID.')
  if(!safeName(name)) throw Error('Enter a short service name without links, account numbers or personal details.')
  if(!['paid','trial'].includes(kind)) throw Error('Choose a plan type.')
  if(cycle!==''&&!Object.hasOwn(cycles,cycle)) throw Error('Check the billing cycle.')
  if(!currencies.includes(unit)&&unit!=='') throw Error('Check the currency.')
  if(cents!==null && (!Number.isInteger(cents)||cents<1||cents>999999999||!unit)) throw Error('Use a positive price and select its currency.')
  for(const d of [charge,end,cancel]) if(d!=='' && (typeof d!=='string'||!validDate(d))) throw Error('Check the dates. Use a year between 1900 and 2199.')
  if(kind==='paid'&&end) throw Error('Only trials have a trial end.')
  if(typeof before!=='boolean') throw Error('Check cancellation terms.')
  return {id,name:name.trim(),kind,cycle,cents,unit,charge,end,cancel,before:!!cancel&&before}
}
export function eventsFor(plan) {
  return [
    {label:plan.before?'Cancel before':'Cancel by',date:plan.cancel,field:'cancel'},
    {label:'Trial ends',date:plan.end,field:'end'},
    {label:'Next charge',date:plan.charge,field:'charge'}
  ].filter(e=>e.date).sort((a,b)=>a.date.localeCompare(b.date))
}
export function upcoming(plans,now=today()) {
  return plans.flatMap(plan=>eventsFor(plan).map(e=>({...e,plan,days:dayNumber(e.date)-dayNumber(now)})))
    .sort((a,b)=>a.days-b.days)
}
export function costGroups(plans) {
  const totals=new Map()
  for (const p of plans) {
    if(p.kind==='trial'||!p.cents||!p.unit||!p.cycle) continue
    const sum=totals.get(p.unit)||{annual:0,count:0,unit:p.unit}
    sum.annual+=p.cents*cycles[p.cycle]
    sum.count++
    totals.set(p.unit,sum)
  }
  return [...totals.values()].sort((a,b)=>b.count-a.count || a.unit.localeCompare(b.unit))
}
export const normalizedName = s=>s.trim().replace(/\s+/g,' ').toLowerCase()
export function comparePlans(plans,transactions,currency) {
  const merchants=new Map()
  for(const t of transactions) {
    if(t.cents>=0)continue
    const key=normalizedName(t.merchant)
    const group=merchants.get(key)||{count:0,last:null}
    group.count++
    if(!group.last||group.last.date<t.date) group.last=t
    merchants.set(key,group)
  }
  return plans.map(plan=>{
    const group=merchants.get(normalizedName(plan.name))
    if(!plan.unit||plan.unit!==currency) return {plan,note:plan.unit?'Other currency':'Unknown currency'}
    if(!group) return {plan,note:'No matching debit'}
    const amount=-group.last.cents
    return {plan,date:group.last.date,amount,count:group.count,note:plan.cents===null?'Name match':amount===plan.cents?'Price matches':'Price differs'}
  })
}
export function makeCalendar(plan,field,now=new Date()) {
  const event=eventsFor(validated(plan)).find(e=>e.field===field)
  if(!event) throw Error('Save a date first.')
  const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,'')
  const escape=s=>s.replace(/[\\,;]/g,c=>'\\'+c)
  const fold=s=>{
    let line='',out=''
    for(const ch of s){
      if(new TextEncoder().encode(line+ch).length>75){out+=line+'\r\n';line=' '}
      line+=ch
    }
    return out+line
  }
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LKNZMZD//SubGuard 1.0//EN',
    'BEGIN:VEVENT','UID:'+plan.id+'-'+field+'@subguard.local','DTSTAMP:'+stamp,
    'DTSTART;VALUE=DATE:'+event.date.replaceAll('-',''),
    'DTEND;VALUE=DATE:'+plusDays(event.date,1).replaceAll('-',''),
    'SUMMARY:'+escape(event.label+' · '+plan.name),'TRANSP:TRANSPARENT',
    'DESCRIPTION:Verify the provider cutoff and time zone. SubGuard cannot cancel plans.',
    'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-P2D','DESCRIPTION:Check subscription terms',
    'END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n')
}
