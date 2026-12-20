import {validDate,parseCents,safeName} from './core.mjs'

// Runs in the isolated world on the top frame, only when the user chooses Scan.
export function readConfirmation() {
  const parts=[]
  const root=document.body
  if(!root) return ''
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
    acceptNode(n) {
      if(n.nodeType===3) return NodeFilter.FILTER_ACCEPT
      if(n.matches('script,style,noscript,svg,iframe,input,textarea,select,template,button,nav,footer,aside,[contenteditable],[hidden],[aria-hidden=true],[role=textbox],form,[inert]')) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    }
  })
  let size=0,count=0
  while(count++<12000&&size<24000&&walker.nextNode()){
    const n=walker.currentNode
    if(n.nodeType===1){
      if(n.matches('div,p,li,h1,h2,h3,h4,br,tr,section,dt,dd,article')) parts.push('\n')
      continue
    }
    const p=n.parentElement
    if(!p||!n.data.trim()||p.isContentEditable||!p.checkVisibility({opacityProperty:true,visibilityProperty:true,checkOpacity:true,checkVisibilityCSS:true}))continue
    const t=n.data.slice(0,1000).trim().replace(/\s+/g,' ')
    if(/@|(?:\d[ -]?){12}|password|passwort|card number|iban|cvv|https?:\/\//i.test(t))continue
    parts.push(t,' ')
    size+=t.length
  }
  return parts.join('').slice(0,24000)
}
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const monName='(?:Jan(?:uary|uar)?|Feb(?:ruary|ruar)?|Mar(?:ch)?|März?|Apr(?:il)?|May|Mai|Jun(?:e|i)?|Jul(?:y|i)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Okt(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Dez(?:ember)?)'
const dateParts=new RegExp('^(?:(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})\\.\\s*(\\d{1,2})\\.\\s*(\\d{4})|(\\d{1,2})(?:\\.|st|nd|rd|th)?\\s+('+monName+')\\.?[,]?\\s+(\\d{4})|('+monName+')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4}))(?!\\d)','iu')
function readDate(str) {
  const m=str.match(dateParts)
  if(!m)return ''
  const name=(m[8]||m[10]||'').toLowerCase().slice(0,3)
  const month=m[2]||m[5]||String(1+months.indexOf(({mär:'mar',mai:'may',okt:'oct',dez:'dec'})[name]||name))
  const iso=[m[1]||m[6]||m[9]||m[12],month.padStart(2,'0'),(m[3]||m[4]||m[7]||m[11]).padStart(2,'0')].join('-')
  return validDate(iso)?iso:''
}
const labels={
  end:/\b(?:(?:free )?trial(?: period)? (?:will )?(?:ends?|expires?|runs until)|trial end date|(?:gratis)?test(?:phase|zeitraum) (?:endet|bis)|probeabo (?:endet|bis))/gi,
  cancel:/\b(?:cancel(?:lation)? (?:deadline|by|before|no later than)|last day to cancel|kündig(?:en|ung) (?:bis|vor)|kündigungsfrist|kündbar bis)/giu,
  charge:/\b(?:next (?:charge|renewal|payment|billing|bill)(?: date)?|renewal date|first (?:payment|charge)(?: date)?|(?:automatically )?renews?|(?:you(?:'ll| will) be |will be )?charged|nächste[rns]? (?:zahlung|abbuchung|abrechnung|verlängerung)|verlängert sich)/giu
}
const cyclePatterns={
  weekly:/\b(?:weekly|wöchentlich|every week|per week|pro woche|je woche)\b|\/\s*(?:week|wk|woche)\b/i,
  monthly:/\b(?:monthly|monatlich|every month|per month|pro monat|je monat)\b|\/\s*(?:month|mo|monat)\b/i,
  quarterly:/\b(?:quarterly|vierteljährlich|every (?:three|3) months|per quarter|pro quartal)\b|\/\s*(?:quarter|quartal)\b/i,
  yearly:/\b(?:yearly|annual(?:ly)?|jährlich|every year|per year|pro jahr|je jahr)\b|\/\s*(?:year|yr|jahr)\b/i
}
const priceRE=/(?<![\p{L}\d.,-])(?:(EUR|USD|GBP|PLN|AZN|€|\$|£|₼|zł)\s*(\d{1,7}(?:[.,]\d{1,2})?)|(\d{1,7}(?:[.,]\d{1,2})?)\s*(EUR|USD|GBP|PLN|AZN|€|\$|£|₼|zł))(?![\p{L}\d]|[.,]\d)/giu
const symbolUnit={'€':'EUR','£':'GBP','₼':'AZN','ZŁ':'PLN','$':''}
export function inspectConfirmation(input) {
  const text=String(input).slice(0,24000).normalize('NFKC').split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n')
  const flat=text.replace(/\n/g,' ')
  const issues=new Set()
  const draft={name:'',kind:'paid',cycle:'',cents:null,unit:'',end:'',cancel:'',charge:'',before:false}
  const trial=/\b(?:free trial|trial (?:ends?|period|started|confirmed)|(?:\d+[- ]day )?trial subscription|testphase|testzeitraum|probeabo)\b/i.test(flat)
  const matches=Object.entries(cyclePatterns).filter(([,re])=>re.test(flat)).map(([key])=>key)
  const confirmed=/\b(?:confirm(?:ed|ation)|thank you for (?:subscribing|joining)|thanks for subscribing|activated|is active|signed up|successfully subscribed|subscription started|bestätig(?:t|ung)|vielen dank für (?:dein|ihr)(?:e|en)? (?:abo|mitgliedschaft)|ist aktiv|abgeschlossen)\b/i.test(flat)
  const subscription=/\b(?:subscription|subscribing|membership|auto[- ]?renew(?:al|s)?|recurring|abonnement|abo|mitgliedschaft|wiederkehrend)\b/i.test(flat)
  if(/\b(?:cancel(?:l)?ed|cancellation confirmed|will not renew|won't renew|non[- ]renewing|auto[- ]?renew(?:al)? (?:is )?(?:off|disabled)|no automatic renewal|gekündigt|verlängert sich nicht|einmalzahlung|no subscription|without (?:a )?subscription|no recurring (?:payments|charges)|kein abo|one[- ](?:off|time) (?:purchase|payment|charge|order))\b/i.test(flat))
    return {error:'This looks like a cancelled or one-time purchase. Check the original terms before adding a plan manually.'}
  if(!text)return {error:'No readable confirmation text. Paste the subscription details or add a plan manually.'}
  const names=[...text.matchAll(/^(?:service|anbieter|merchant|dienst|anbietername|subscription name|provider|plan|tarif)\s*[:–-]\s*([^\n]{1,70})$/gim)]
  const providers=names.filter(m=>!/^(?:plan|tarif)/i.test(m[0]))
  const uniqueFields=arr=>new Set(arr.map(m=>m[1].trim().toLowerCase())).size
  if(uniqueFields(providers)>1||uniqueFields(names.filter(m=>!providers.includes(m)))>1)
    return {error:'More than one plan detected. Paste the confirmation for a single service.'}
  const named=names.find(m=>!/^(?:plan|tarif)/i.test(m[0]))||names[0]
  if(named&&safeName(named[1])&&!priceRE.test(named[1])) draft.name=named[1]
  const joined=text.match(/(?:thanks|thank you) for subscribing to ([^\n!?.]{1,70})(?=[\n!?.]|$)/i)
  if(!draft.name&&joined&&safeName(joined[1]))draft.name=joined[1].trim()
  priceRE.lastIndex=0
  if(trial)draft.kind='trial'
  if(matches.length===1) draft.cycle=matches[0]
  if(matches.length>1)issues.add('Multiple billing cycles found. Choose the correct one.')
  for(const [field,re] of Object.entries(labels)){
    const candidates=new Map()
    for(const m of flat.matchAll(re)){
      let tail=flat.slice(m.index+m[0].length,m.index+m[0].length+85)
      tail=tail.replace(/^[\s:–-]*(?:(?:is|will be|am|zum|on|by|before|starting|automatically|monthly|annually|yearly|weekly|quarterly|monatlich|jährlich|automatisch)\s+){0,3}/i,'')
      if(field==='charge')tail=tail.replace(/^(?:(?:EUR|USD|GBP|PLN|AZN|€|\$|£|₼)\s*\d+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?\s*(?:EUR|USD|GBP|PLN|AZN|€|\$|£|₼))\s*(?:(?:per (?:month|year|week|quarter)|monthly|yearly|annually|weekly|quarterly|monatlich|jährlich|\/(?:month|year|week))\s+)?(?:on|am|starting(?: on)?)\s+/i,'')
      const d=readDate(tail)
      if(d)candidates.set(d,!!candidates.get(d)||/before| vor\b/i.test(m[0])||/^\s*:?\s*before\b/i.test(flat.slice(m.index+m[0].length)))
      else if(/^\d{1,4}[-./]\d/.test(tail))issues.add('Check the date format. Ambiguous or invalid dates were left blank.')
    }
    if(candidates.size===1){
      draft[field]=[...candidates.keys()][0]
      if(field==='cancel')draft.before=candidates.get(draft[field])
    }else if(candidates.size>1) issues.add('Conflicting dates found. Check the provider’s confirmation.')
  }
  if(!(trial||subscription||matches.length||draft.charge)||!(draft.charge||draft.end||draft.cancel||confirmed&&(matches.length||subscription||trial)||trial&&matches.length))
    return {error:'No clear subscription confirmation found. Try the section with the recurring price and dates, or enter details manually.'}
  const prices=new Map()
  for(const m of flat.matchAll(priceRE)){
    const amount=parseCents(m[2]||m[3])
    if(!amount) continue
    const symbol=(m[1]||m[4]).toUpperCase()
    const unit=symbolUnit[symbol]??symbol
    const preceding=flat.slice(Math.max(0,m.index-35),m.index)
    const following=flat.slice(m.index+m[0].length,m.index+m[0].length+30)
    const explicit=/^\s*(?:\/\s*(?:week|wk|woche|month|mo|monat|year|yr|jahr|quarter|quartal)|(?:per|every|pro|je) (?:week|woche|month|monat|year|jahr|quarter|quartal)|weekly|monthly|yearly|quarterly|annually|monatlich|jährlich|wöchentlich|vierteljährlich)\b/i.test(following)
    if(!explicit && /(?:tax|discount|save|paid today|due today|total today|rabatt|heute|vat)\s*:?\s*$/i.test(preceding)) continue
    const key=amount+symbol
    prices.set(key,{amount,unit,explicit:explicit||prices.get(key)?.explicit})
  }
  const recurring=[...prices.values()].filter(p=>p.explicit)
  const choices=recurring.length?recurring:[...prices.values()]
  if(choices.length===1){
    draft.cents=choices[0].amount
    draft.unit=choices[0].unit
    if(!draft.unit)issues.add('A $ sign alone does not identify a currency. Confirm the currency.')
  }else if(choices.length>1)issues.add('Multiple prices found. Enter the recurring price.')
  if(!draft.cancel&&/cancel|kündig|kündbar/i.test(flat)) issues.add('No exact cancellation date found. Verify any notice period with the provider.')
  if(!draft.end&&trial)issues.add('The trial end date needs confirmation.')
  if(draft.cancel&&((draft.charge&&draft.cancel>draft.charge)||(draft.end&&draft.cancel>draft.end)))issues.add('The listed cancellation date follows a charge or trial end. Verify which period it covers.')
  return {draft,issues:[...issues]}
}
