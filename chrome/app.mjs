import {validated,parseCents,plusDays,today,upcoming,eventsFor,costGroups,comparePlans,makeCalendar} from './core.mjs'
import {readConfirmation,inspectConfirmation} from './scan.mjs'
import {savedPlans,commit,checkChange} from './storage.mjs'
import {startMoneyGuard} from './moneyguard/src/app.mjs'

const $=id=>document.getElementById(id)
const demo=document.body.classList.contains('demo')
const popup=document.body.classList.contains('popup')
const blank={name:'',kind:'paid',cycle:'',cents:null,unit:'',charge:'',cancel:'',end:'',before:false}
let plans=[],editing,filter='all',timer,readToken=0,reportRows=null,reportCurrency='',confirming=false
const moneyText=(cents,unit)=>new Intl.NumberFormat('en-US',{style:'currency',currency:unit}).format(cents/100)
const priceText=p=>p.cents?moneyText(p.cents,p.unit):'Unknown'
const cap=s=>s[0].toUpperCase()+s.slice(1)
function dateText(date,year=false){
  if(!date)return '—'
  return new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC',...((year||date.slice(0,4)!==today().slice(0,4))?{year:'numeric'}:{})})
}
function el(tag,cls='',text=''){
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  return n
}
const span=(text,cls)=>el('span',cls,text)
function glyph(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('class','glyph')
  svg.setAttribute('aria-hidden','true')
  const use=document.createElementNS(svg.namespaceURI,'use')
  use.setAttribute('href','#i-'+name)
  svg.append(use)
  return svg
}
for(const i of document.querySelectorAll('i[data-icon]'))i.append(glyph(i.dataset.icon))
const logos=new Map([['Orbit Pro',[2,'planet']],['Cloudnest',[1,'box']],['Frame Studio',[0,'reel']],['Soundline',[3,'sound']],['Sola',[5,'sun']],['Summit',[4,'peak']]])
function logo(name){
  const [color,shape]=logos.get(name)||[name.codePointAt(0)%6,'']
  const node=span('','logo c'+color)
  node.setAttribute('aria-hidden','true')
  node.append(shape?glyph(shape):Array.from(name)[0].toUpperCase())
  return node
}
function seed(){
  const date=d=>plusDays(today(),d)
  const data=[
    ['Orbit Pro','trial',1499,'monthly',4,2],
    ['Cloudnest','paid',999,'monthly',5],
    ['Frame Studio','paid',23988,'yearly',9,7],
    ['Soundline','paid',1199,'monthly',12],
    ['Sola','trial',799,'monthly',16,15],
    ['Summit','paid',2400,'quarterly',20]
  ]
  return data.map(([name,kind,cents,cycle,d,c],i)=>validated({...blank,id:'sample-'+i,name,kind,cents,cycle,unit:'EUR',charge:date(d),cancel:c?date(c):'',end:kind==='trial'?date(d):''}))
}
function message(text){
  clearTimeout(timer)
  $('toast').textContent=text
  $('toast').hidden=false
  timer=setTimeout(()=>{$('toast').hidden=true},3200)
}
function updateSummary(){
  const trials=plans.filter(p=>p.kind==='trial').length
  const groups=costGroups(plans)
  const current=groups.find(g=>g.unit===$('group').value)||groups[0]
  $('group').replaceChildren(...groups.map(g=>new Option(g.unit,g.unit)))
  $('group').hidden=groups.length<2
  if(current)$('group').value=current.unit
  $('monthly').textContent=current?moneyText(current.annual/12,current.unit):'—'
  $('annual').textContent=current?moneyText(current.annual,current.unit)+' per year':'No priced active plans'
  $('estimate').textContent=current?current.count+' active '+(current.count===1?'plan':'plans')+' in '+current.unit+' · Trials excluded':'Add a price and billing cycle for an estimate.'
  const future=upcoming(plans).filter(e=>e.days>=0)
  const ids=new Set()
  const agenda=future.filter(e=>!ids.has(e.plan.id)&&ids.add(e.plan.id)).slice(0,popup?2:3)
  $('window').textContent=agenda.length>1?'Next '+agenda.length+' plans':''
  $('agenda').replaceChildren()
  for(const e of agenda){
    const row=el('button','agenda-item')
    const name=span(e.plan.name,'name')
    name.append(span(e.label+' · '+dateText(e.date),'sub'))
    const when=e.days===0?'Today':e.days===1?'Tomorrow':'In '+e.days+' days'
    row.append(logo(e.plan.name),name,span(when,'badge '+(e.days<=3?'urgent':'later')))
    row.onclick=()=>editor(e.plan)
    $('agenda').append(row)
  }
  if(!agenda.length)$('agenda').append(el('p','empty',plans.length?'No upcoming dates. Review any past dates.':'Add a plan with a date to see it here.'))
  $('allCount').textContent=plans.length
  $('trialCount').textContent=trials
  $('paidCount').textContent=plans.length-trials
  const stale=plans.filter(p=>eventsFor(p).some(e=>e.date<today())).length
  $('subtitle').textContent=plans.length?plans.length+' '+(plans.length===1?'plan':'plans')+' tracked · '+trials+' free '+(trials===1?'trial':'trials')+(stale?' · '+stale+' with past dates':''):'Scan a confirmation or add a plan to get started.'
}
function paintList(){
  const query=$('query').value.toLowerCase().trim()
  const list=$('list')
  list.replaceChildren()
  const shown=plans.filter(p=>(filter==='all'||filter===p.kind)&&p.name.toLowerCase().includes(query))
  for(const p of shown){
    const r=el('button','planrow')
    r.title='Review '+p.name
    const name=span('','service')
    name.append(logo(p.name),span(p.name,'name'))
    const status=span(p.kind==='trial'?'Free trial':'Active','badge '+p.kind)
    const price=span(priceText(p),'price')
    price.append(span((p.cycle?cap(p.cycle):'Cycle unknown')+(p.kind==='trial'?' after trial':''),'sub'))
    const next=span(dateText(p.charge,true),'nextdate'+(p.charge&&p.charge<today()?' past':''))
    if(p.end)next.append(span('Trial ends '+dateText(p.end),'sub'+(p.end<today()?' past':'')))
    const deadline=span(p.cancel?(p.before?'Before ':'By ')+dateText(p.cancel):'Not set','deadline'+(p.cancel?(p.cancel<today()?' past':''):' sub'))
    r.append(name,status,price,next,deadline,glyph('right'))
    r.onclick=()=>editor(p)
    list.append(r)
  }
  if(!shown.length){
    const empty=el('div','empty')
    empty.append(el('b','',plans.length?'No matching plans':'Your list is empty'),plans.length?'Try another search or filter.':'Use Scan text to try an example, or add a plan manually.')
    list.append(empty)
  }
  document.querySelectorAll('[data-filter]').forEach(n=>n.setAttribute('aria-pressed',String(filter===n.dataset.filter)))
}
function renderComparison(){
  if(popup)return
  $('mgBody').replaceChildren()
  $('matchPanel').hidden=!reportRows
  $('savedCount').textContent=plans.length+' saved '+(plans.length===1?'plan':'plans')+' available for comparison'
  if(!reportRows)return
  for(const m of comparePlans(plans,reportRows,reportCurrency)){
    const r=el('tr')
    const p=m.plan
    for(const text of [p.name,priceText(p)+(p.cycle?' · '+p.cycle:''),m.count||'—',m.amount?moneyText(m.amount,reportCurrency)+' · '+dateText(m.date,true):'—',m.note])r.append(el('td','',text))
    $('mgBody').append(r)
  }
  if(!plans.length){
    const r=el('tr'),cell=el('td','','Add a subscription in Overview to compare it with these debits.')
    cell.colSpan=5;r.append(cell);$('mgBody').append(r)
  }
}
function draw(){
  updateSummary()
  if(!popup){paintList();renderComparison()}
}
async function load(){
  const token=++readToken
  try{
    const rows=await savedPlans()
    if(token===readToken){plans=rows;draw()}
  }catch{message('Could not read local plans. Reopen SubGuard.')}
}
function showPanel(id,title){
  for(const key of ['instructions','editor','reader'])$(key).hidden=key!==id
  $('dialogTitle').textContent=title
  if(!$('dialog').open)$('dialog').showModal()
  $('dialog').scrollTop=0
}
function paste(){
  $('parseError').textContent=''
  showPanel('reader','Scan text')
  $('source').focus()
}
function tryScan(str,output){
  const result=inspectConfirmation(str)
  if(result.error){$(output).textContent=result.error;return}
  editor(undefined,result)
}
async function scanTab(){
  $('scan').disabled=true
  $('scanMessage').textContent=''
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
    if(!tab||!/^https?:\/\//i.test(tab.url||''))throw Error()
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:readConfirmation})
    tryScan(result,'scanMessage')
  }catch{
    $('scanMessage').textContent='This page is unavailable. Try an ordinary website or paste the confirmation text.'
  }finally{$('scan').disabled=false}
}
function toggleTrial(){
  const trial=$('kind').value==='trial'
  $('endLabel').hidden=!trial
  $('priceLabel').textContent=trial?'Price after trial':'Recurring price'
}
function downloadEvent(p,field){
  const a=el('a')
  a.href=URL.createObjectURL(new Blob([makeCalendar(p,field)],{type:'text/calendar;charset=utf-8'}))
  a.download='SubGuard-'+field+'.ics'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function editor(existing,scan){
  editing=existing
  const p=existing||scan?.draft||blank
  $('service').value=p.name
  $('price').value=p.cents?(p.cents/100).toFixed(2):''
  for(const key of ['kind','cycle','unit','charge','end','cancel'])$(key).value=p[key]
  $('rule').value=p.before?'before':'by'
  $('review').textContent=scan?'Check each suggested value against the confirmation. Fill in any missing terms.':existing?'Verify cutoff times with the provider. Dates stay fixed until you update them.':'Leave unknown terms blank. Enter only dates the provider gives you.'
  $('issues').textContent=scan?.issues.join(' ')||''
  $('saveError').textContent=''
  $('remove').hidden=!existing
  $('back').hidden=!scan
  $('back').onclick=()=>$('source').value?paste():$('dialog').close()
  undoRemove()
  $('calendars').replaceChildren()
  if(existing&&eventsFor(existing).length){
    $('calendars').append(el('p','','Download a saved date to import into your calendar.'))
    for(const e of eventsFor(existing)){
      const button=el('button')
      button.type='button'
      button.append(span('','cal-icon'),e.label)
      button.firstChild.append(glyph('calendar'))
      button.onclick=()=>downloadEvent(existing,e.field)
      $('calendars').append(button)
    }
  }
  toggleTrial()
  showPanel('editor',existing?'Edit plan':scan?'Review detected plan':'Add plan')
  if(!p.name)$('service').focus()
}
function undoRemove(){
  confirming=false
  $('remove').textContent='Remove'
  $('removeNote').hidden=true
}
async function write(p,remove=false){
  $('save').disabled=true
  $('remove').disabled=true
  try{
    const plan=validated(p)
    if(demo){
      checkChange(plan,editing,plans)
      if(remove)plans=plans.filter(x=>x.id!==plan.id)
      else if(editing)plans=plans.map(x=>x.id===plan.id?plan:x)
      else plans.push(plan)
    }else await commit(plan,editing,remove)
    $('dialog').close()
    filter='all';$('query').value=''
    if(demo)draw()
    else await load()
    message(remove?'Removed from SubGuard only.':demo?'Saved for this demo session.':'Plan saved on this device.')
  }catch(err){
    $('saveError').textContent=err.message||'Unable to save. Try again.'
    $('saveError').scrollIntoView({block:'nearest'})
  }finally{$('save').disabled=false;$('remove').disabled=false}
}
$('editor').onsubmit=async ev=>{
  ev.preventDefault()
  const value=$('price').value.trim(),cents=parseCents(value)
  if(value&&!cents){$('saveError').textContent='Use a price above zero, with up to two decimals and no thousands separator.';return}
  const fields=Object.fromEntries(['kind','cycle','unit','charge','end','cancel'].map(key=>[key,$(key).value]))
  if(fields.kind!=='trial')fields.end=''
  await write({...fields,id:editing?.id||crypto.randomUUID(),name:$('service').value.trim(),cents,before:$('rule').value==='before'})
}
$('editor').oninput=()=>{
  undoRemove()
  $('saveError').textContent=''
  $('calendars').replaceChildren()
}
$('remove').onclick=async()=>{
  if(!editing)return
  if(confirming){await write(editing,true);return}
  confirming=true
  $('remove').textContent='Confirm removal'
  $('removeNote').hidden=false
  $('removeNote').scrollIntoView({block:'nearest'})
}
$('close').onclick=()=>$('dialog').close()
$('dialog').onclose=()=>{
  $('source').value=''
  $('editor').reset()
  editing=undefined
  $('calendars').replaceChildren()
}
$('kind').onchange=toggleTrial
$('reader').onsubmit=ev=>{ev.preventDefault();tryScan($('source').value,'parseError')}
$('example').onclick=()=>{
  const d=today()
  $('source').value=['Your subscription is confirmed','Service: Studio Plus','Free trial ends '+plusDays(d,14),'Then €12.50 per month','Next payment: '+plusDays(d,14),'Cancel before '+plusDays(d,13)].join('\n')
  $('parseError').textContent=''
}
$('paste').onclick=$('miniPaste').onclick=paste
$('add').onclick=$('miniAdd').onclick=()=>editor()
$('scan').onclick=scanTab
$('open').onclick=$('seeAll').onclick=()=>chrome.runtime.openOptionsPage()
$('help').onclick=()=>showPanel('instructions','How SubGuard works')
$('group').onchange=updateSummary
$('query').oninput=paintList
for(const button of document.querySelectorAll('[data-filter]'))button.onclick=()=>{filter=button.dataset.filter;paintList()}
function switchView(mg){
  $('workspace').hidden=mg
  $('mg').hidden=!mg
  $('overview').setAttribute('aria-pressed',String(!mg))
  $('money').setAttribute('aria-pressed',String(mg))
  window.scrollTo(0,0)
}
$('overview').onclick=()=>switchView(false)
$('money').onclick=()=>switchView(true)
if(!popup)startMoneyGuard((rows,currency)=>{
  reportRows=rows
  reportCurrency=currency
  renderComparison()
})
if(demo){
  $('privacy').textContent='Demo session'
  $('footnote').textContent='Sample plans · Changes last until you reload this page.'
  $('storageHint').textContent='Demo changes stay in this tab until reload. In the extension, reviewed plans are saved on this device.'
  $('reset').hidden=false
  $('reset').onclick=()=>{
    plans=seed();$('query').value='';filter='all';$('clear').click();draw();message('Sample plans restored.')
  }
  plans=seed()
  draw()
}else{
  $('footnote').textContent='Dates stay as entered. Update them after renewals and check cutoff times with the provider.'
  $('storageHint').textContent='Reviewed plans are stored in this local Chrome profile. The page text is never added to your saved plans.'
  chrome.storage.onChanged.addListener((_,area)=>{if(area==='local')load()})
  load()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()})
setInterval(()=>{if(!document.hidden)updateSummary()},60000)

// Extension navigation accepts a fixed view name, with no imported page data.
if(!popup&&!demo){
  const route=location.hash.slice(1)
  if(route==='moneyguard')switchView(true)
  if(route==='scan')paste()
  if(route==='add')editor()
  if(route)history.replaceState(null,'',location.pathname)
}
