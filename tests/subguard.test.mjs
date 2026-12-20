import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {inspectConfirmation as scan} from '../chrome/scan.mjs'
import {comparePlans,costGroups,makeCalendar,parseCents,plusDays,today,upcoming,validated,validDate} from '../chrome/core.mjs'
import {badgeCount,checkChange,commit,savedPlans} from '../chrome/storage.mjs'
import {inspectCSV,suggestMapping,normalizeTable,approvedTransactions} from '../chrome/moneyguard/src/importer.mjs'
import {analyze} from '../chrome/moneyguard/src/engine.mjs'

const p={id:'123',name:'North Cloud',kind:'paid',cycle:'monthly',cents:1000,unit:'EUR',charge:'2028-03-04',end:'',cancel:'2028-03-01',before:true}
const sample='Subscription confirmed\nService: North Cloud\nPrice: EUR 10.00/month\nNext payment: 2028-03-04\nCancel before March 1st, 2028'
test('English receipt separates charge and exclusive cutoff',()=>{
  const {draft,issues}=scan(sample)
  assert.deepEqual({id:'123',...draft},p)
  assert.deepEqual(issues,[])
})
test('German dates, recurring price and trial with inclusive cutoff',()=>{
  const {draft}=scan('Abo abgeschlossen\nAnbieter: Musik\n14,90 € monatlich\nTestphase endet am 12.02.2027\nKündigen bis 10.02.2027\nNächste Zahlung am 13. Februar 2027')
  assert.deepEqual(draft,{name:'Musik',kind:'trial',cents:1490,unit:'EUR',cycle:'monthly',end:'2027-02-12',cancel:'2027-02-10',charge:'2027-02-13',before:false})
})
test('do not treat zero paid today as future price',()=>{
  const {draft}=scan('Subscription confirmed\nFree trial ends on December 24th, 2026.\nPaid today $0.00\nYou will be charged $11.99 per month starting December 25, 2026.')
  assert.equal(draft.charge,'2026-12-25')
  assert.equal(draft.end,'2026-12-24')
  assert.equal(draft.cents,1199)
  assert.equal(draft.unit,'')
  assert.equal(draft.cancel,'')
})
test('a provider name may follow a confirmation phrase',()=>{
  assert.equal(scan('Thanks for subscribing to Coral!\nUSD 5/month').draft.name,'Coral')
})
test('no estimated deadline from duration, relative notice or renewal',()=>{
  const {draft,issues}=scan('Subscription confirmed\n14-day free trial\nCancel at least 24 hours before renewal\nNext charge on May 1, 2027')
  assert.equal(draft.cancel,'')
  assert.equal(draft.end,'')
  assert.ok(issues.length>=2)
})
test('ambiguous and impossible dates stay unknown',()=>{
  for(const d of ['02/01/2027','04.13.2028','2027-02-29','Apr 31, 2028','2027-06-030']){
    const r=scan('Subscription confirmed\nRenews '+d)
    assert.equal(r.draft.charge,'')
  }
})
test('conflicting dates, rates or cycles require review',()=>{
  const {draft,issues}=scan('Subscription confirmed\nNext charge on 2028-01-02\nNext charge on 2028-01-03\n€15/month or €90/year')
  assert.equal(draft.charge,'');assert.equal(draft.cents,null);assert.equal(draft.cycle,'')
  assert.ok(issues.length>=3)
})
test('distinguish multiple merchants',()=>{
  assert.ok(scan(sample+'\nService: Red Sky').error)
})
test('ignore misleading price fragments and totals',()=>{
  for(const s of ['€1.200,50','1,000.00 USD','€123.456','€0.00','€123456789','Due today: €27.20']){
    assert.equal(scan('Subscription confirmed\nMonthly\n'+s).draft.cents,null,s)
  }
  assert.equal(scan('Subscription confirmed\nPaid today: €2.50\nThen €24.70 per quarter').draft.cents,2470)
})
test('handle supported cycles and currencies',()=>{
  for(const [text,unit,cycle] of [['1.05 PLN weekly','PLN','weekly'],['£45/year','GBP','yearly'],['₼3.20/month','AZN','monthly'],['20 zł quarterly','PLN','quarterly'],['USD 12 annually','USD','yearly']]){
    const {draft}=scan('Subscription is active\n'+text)
    assert.equal(draft.unit,unit);assert.equal(draft.cycle,cycle)
  }
})
test('decline cancellation, non-recurring, empty and pricing-only pages',()=>{
  for(const text of ['','Plans from $15/month. Start today.','Welcome! Compare membership plans €22/month','Order confirmed. One-time purchase','No subscription required. Order confirmed.','Your subscription is cancelled. Next charge 2028-05-01',sample+'\nAuto-renewal is off','Ihr Abo ist gekündigt','Buy this monthly magazine','€20.00']){
    assert.ok(scan(text).error,text)
  }
})
test('reject personal-looking and unsafe merchant labels',()=>{
  for(const name of ['test@example.org','<svg>','1234 5678 9012 3456','https://example.test','evil\nscript','\u202eabcd']){
    assert.throws(()=>validated({...p,name}))
  }
})
test('allowlisted persistence strips source text, URLs and arbitrary fields',()=>{
  assert.deepEqual(validated({...p,url:'https://test.invalid',raw:'raw',other:true}),p)
})
test('integer minor units and optional fields',()=>{
  assert.equal(parseCents('30,5'),3050);assert.equal(parseCents('0.01'),1)
  for(const value of ['1e4','1,000','-4','0.00','1.235','12345678'])assert.equal(parseCents(value),null)
  for(const change of [{unit:''},{cents:0},{cycle:'__proto__'},{kind:'other'},{end:'2027-02-01'},{cancel:'2027-02-30'}])assert.throws(()=>validated({...p,...change}))
  assert.equal(validated({...p,cents:null,cycle:'',unit:''}).cents,null)
})
test('calendar day arithmetic stays stable at leap days and DST',()=>{
  assert.equal(plusDays('2028-02-28',2),'2028-03-01')
  assert.equal(plusDays('2027-03-28',1),'2027-03-29')
  assert.equal(today(new Date(2028,1,29,23,59)),'2028-02-29')
  assert.equal(validDate('2028-02-29'),true)
  assert.equal(validDate('2027-02-29'),false)
  assert.equal(upcoming([p],'2028-02-29')[0].days,1)
})
test('upcoming badge counts plans once, without stale or distant dates',()=>{
  assert.equal(badgeCount([p],'2028-03-01'),1)
  assert.equal(badgeCount([p],'2028-03-05'),0)
  assert.equal(badgeCount([p],'2028-02-15'),0)
  assert.equal(badgeCount([p,{...p,id:'a'}],'2028-02-27'),2)
})
test('costs keep currencies separate and exclude trials and unknown costs',()=>{
  assert.deepEqual(costGroups([p,{...p,kind:'trial'},{...p,cents:null},{...p,cycle:''},{...p,cycle:'quarterly'},{...p,cycle:'yearly'},{...p,unit:'USD',cycle:'weekly'}]),[{annual:17000,count:3,unit:'EUR'},{annual:52000,count:1,unit:'USD'}])
})
test('calendar export preserves before, date, escaping and byte folding',()=>{
  const cal=makeCalendar({...p,name:'Ä'.repeat(50)+', Ltd; GmbH'},'cancel')
  assert.match(cal,/DTSTART;VALUE=DATE:20280301\r\nDTEND;VALUE=DATE:20280302/)
  assert.match(cal,/TRIGGER:-P2D/);assert.match(cal,/Cancel before/)
  assert.ok(cal.replaceAll('\r\n ','').includes('\\, Ltd\\; GmbH'))
  for(const line of cal.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75)
  assert.throws(()=>makeCalendar(p,'end'))
})
test('block duplicates and stale edits',()=>{
  assert.throws(()=>checkChange({...p,name:' north  cloud ',id:'2'},undefined,[p]))
  assert.throws(()=>checkChange(p,p,[{...p,cents:3}]))
  assert.throws(()=>checkChange(p,p,[]))
  checkChange({...p,name:'Other'},p,[p])
})
test('local storage adapter saves reviewed fields only and removes one record',async()=>{
  const raw={unrelated:5}
  globalThis.chrome={storage:{local:{get:async()=>raw,set:async x=>Object.assign(raw,x),remove:async k=>delete raw[k]}}}
  const desc=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:async(_,f)=>f()}}})
  try{
    await commit({...p,raw:'unsafe'},undefined)
    assert.deepEqual(await savedPlans(),[p])
    await commit(p,p,true)
    assert.deepEqual(raw,{unrelated:5})
  }finally{
    delete globalThis.chrome
    if(desc)Object.defineProperty(globalThis,'navigator',desc)
    else delete globalThis.navigator
  }
})
test('real MoneyGuard importer, exclusions and report remain independent of plans',()=>{
  const table=inspectCSV('Date,Merchant,Amount,Currency\n2028-01-04,North Cloud,-10.00,EUR\n2028-02-04,NORTH CLOUD,-10.00,EUR\n2028-03-04,North Cloud,-12.00,EUR\n2028-03-04,North Cloud,-12.00,EUR\n2028-03-05,North Cloud,7.00,EUR',',')
  const mapping=suggestMapping(table.headers)
  const draft=normalizeTable(table,{mapping,dateFormat:'ISO',decimal:'.',sign:'negative',mode:'signed',currency:'EUR'})
  const rows=approvedTransactions(draft,new Set([5]))
  const original=structuredClone(rows)
  const [m]=comparePlans([p],rows,'EUR')
  assert.equal(m.note,'Price differs');assert.equal(m.count,3);assert.equal(m.amount,1200)
  assert.equal(comparePlans([p],rows,'PLN')[0].note,'Other currency')
  assert.equal(comparePlans([{...p,name:'North'}],rows,'EUR')[0].note,'No matching debit')
  assert.deepEqual(rows,original)
  const result=analyze(rows,0)
  assert.equal(result.expenses,3200);assert.equal(result.income,700);assert.equal(result.recurring.length,1)
})
test('base MV3 permissions and bundled assets before first-party site configuration',()=>{
  const manifest=JSON.parse(readFileSync('chrome/manifest.json'))
  assert.equal(manifest.manifest_version,3)
  assert.deepEqual(manifest.permissions.sort(),['activeTab','alarms','scripting','storage'])
  assert.ok(!manifest.host_permissions&&!manifest.content_scripts&&!manifest.web_accessible_resources)
  assert.match(manifest.content_security_policy.extension_pages,/connect-src 'none'/)
  for(const file of [...Object.values(manifest.icons),manifest.background.service_worker])assert.ok(existsSync('chrome/'+file))
})
