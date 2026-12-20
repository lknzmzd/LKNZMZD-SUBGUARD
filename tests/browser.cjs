const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const ext=path.resolve('dist/extension')
const manifest=JSON.parse(fs.readFileSync(path.join(ext,'manifest.json')))
const demo=pathToFileURL(path.resolve('dist/LKNZMZD-SubGuard-'+manifest.version+'-Demo.html')).href
const errors=[]
async function open(b,width=1280,height=900){
  const page=await b.newPage({viewport:{width,height},acceptDownloads:true})
  page.setDefaultTimeout(4500)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  return page
}
async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true})
  try{
    const pg=await open(browser)
    const network=[]
    pg.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())})
    await pg.goto(demo)
    assert.equal(await pg.innerText('#monthly'),'€49.97')
    await pg.click('[data-filter=trial]')
    assert.equal(await pg.locator('#list .planrow').count(),2)
    await pg.fill('#query','orbit')
    assert.equal(await pg.locator('#list .planrow').count(),1)
    await pg.click('#list .planrow')
    const downloaded=pg.waitForEvent('download')
    await pg.locator('#calendars button').first().click()
    const dl=await downloaded
    assert.match(fs.readFileSync(await dl.path(),'utf8'),/SUMMARY:Cancel by · Orbit Pro/)
    await pg.click('#close')
    await pg.click('#paste')
    await pg.fill('#source','One-time purchase')
    await pg.click('#reader .primary')
    assert.ok(await pg.isVisible('#parseError'))
    await pg.click('#example');await pg.click('#reader .primary')
    assert.equal(await pg.inputValue('#service'),'Studio Plus')
    assert.equal(await pg.inputValue('#price'),'12.50')
    assert.equal(await pg.inputValue('#rule'),'before')
    await pg.click('#save')
    assert.equal(await pg.innerText('#allCount'),'7')
    assert.equal(await pg.innerText('#monthly'),'€49.97')
    await pg.click('#list .planrow:last-child')
    await pg.selectOption('#kind','paid')
    await pg.selectOption('#unit','USD')
    await pg.click('#save')
    await pg.selectOption('#group','USD')
    assert.equal(await pg.innerText('#monthly'),'$12.50')
    await pg.click('#list .planrow:last-child')
    await pg.click('#remove')
    assert.ok(await pg.isVisible('#removeNote'))
    await pg.click('#remove')
    assert.equal(await pg.innerText('#allCount'),'6')
    await pg.click('#money')
    await pg.click('#demo')
    await pg.click('#analyze')
    assert.match(await pg.innerText('#mgBody'),/Price matches/)
    assert.match(await pg.innerText('#mgBody'),/Price differs/)
    await pg.selectOption('#currency','GBP')
    assert.ok(!await pg.isVisible('#matchPanel'))
    await pg.click('#clear')
    assert.equal(await pg.innerText('#mgBody'),'')
    await pg.setInputFiles('#file',{name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Merchant,Amount,Currency\n2027-01-03,Soundline,-11.99,EUR\n2027-01-04,Soundline,35.00,EUR')})
    for(const [key,val] of [['currency','EUR'],['dateFormat','ISO'],['decimal','.'],['sign','negative']])await pg.selectOption('#'+key,val)
    await pg.click('#preview')
    await pg.click('#analyze')
    assert.match(await pg.innerText('#mgBody'),/Price matches/)
    assert.match(await pg.innerText('#expenses'),/11.99/)
    await pg.click('#overview')
    await pg.click('#reset')
    assert.ok(!await pg.isVisible('#results'))
    for(const width of [320,390,768,1024,1440]){
      await pg.setViewportSize({width,height:820})
      assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout overflow '+width)
      await pg.click('#money')
      await pg.click('#demo');await pg.click('#analyze')
      assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'statement overflow '+width)
      await pg.click('#overview')
    }
    assert.deepEqual(network,[])
    console.log('PASS  Standalone demo, search, trial scan, edits, removal, ICS, multiple currencies, CSV upload, MoneyGuard, 5 viewport sizes and no network')
    // Exercise shipped HTML & modules with a simulated Chrome extension boundary.
    const popup=await open(browser,394,599)
    await popup.route('https://subguard.test/**',async route=>{
      const file=new URL(route.request().url()).pathname.slice(1)
      if(!/^[a-z0-9./-]+$/i.test(file)||file.includes('..')||!fs.existsSync(path.join(ext,file)))return route.abort()
      const type=file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'
      return route.fulfill({path:path.join(ext,file),contentType:type,headers:{'Content-Security-Policy':manifest.content_security_policy.extension_pages}})
    })
    await popup.addInitScript(()=>{
      let listener
      window.chrome=window.chrome||{}
      Object.assign(window.chrome,{
        storage:{onChanged:{addListener(cb){listener=cb}},local:{
          get:async()=>JSON.parse(localStorage.getItem('mock')||'{}'),
          set:async record=>{localStorage.setItem('mock',JSON.stringify({...await chrome.storage.local.get(),...record}));listener({},'local')},
          remove:async key=>{const data=await chrome.storage.local.get();delete data[key];localStorage.setItem('mock',JSON.stringify(data));listener({},'local')}
        }},
        tabs:{query:async()=>[{id:20,url:window.blocked?'chrome://settings':'https://checkout.test/confirmation'}]},
        scripting:{executeScript:async({target,func})=>{
          if(target.tabId!==20||func.name!=='readConfirmation')throw Error('wrong tab or function')
          return [{result:window.receipt}]
        }},
        runtime:{openOptionsPage:()=>location.assign('https://subguard.test/index.html')}
      })
    })
    const {readConfirmation,inspectConfirmation}=await import('../chrome/scan.mjs')
    const receipt=await open(browser)
    await receipt.goto(pathToFileURL(path.resolve('tests/confirmation.html')).href)
    const extracted=inspectConfirmation(await receipt.evaluate(readConfirmation)).draft
    assert.equal(extracted.name,'Orbit Pro')
    assert.equal(extracted.cents,1499)
    assert.equal(extracted.before,true)
    assert.ok(extracted.end&&extracted.charge&&extracted.cancel)
    await receipt.setContent('<h1>Subscription confirmed</h1><p>Service: Metro Lab</p><p>Free trial ends 2028-03-10</p><p>Then 15,99 € monthly</p><p>Next charge: 2028-03-10</p><p>Cancel before 2028-03-08</p><input value="private"><p>private@test.invalid</p><form>private code</form><textarea>private</textarea><div hidden>private</div><div style="opacity:0">private</div><span contenteditable>private</span><p>1234 5678 9012 3456</p><iframe srcdoc="<p>private</p>"></iframe>')
    const visible=await receipt.evaluate(readConfirmation)
    assert.doesNotMatch(visible,/private|1234/)
    assert.match(visible,/Metro Lab/)
    await popup.goto('https://subguard.test/popup.html')
    await popup.evaluate(str=>{window.receipt=str;window.blocked=true},visible)
    await popup.click('#scan')
    assert.ok(await popup.isVisible('#scanMessage'))
    await popup.evaluate(()=>window.blocked=false)
    await popup.click('#scan')
    assert.equal(await popup.inputValue('#service'),'Metro Lab')
    assert.equal(await popup.inputValue('#price'),'15.99')
    assert.equal(await popup.inputValue('#cancel'),'2028-03-08')
    assert.equal(await popup.evaluate(()=>localStorage.length),0)
    if(process.env.SHOTS)await popup.screenshot({path:'../work/popup-edit.png'})
    await popup.click('#save')
    await popup.waitForSelector('#agenda .agenda-item')
    const persisted=await popup.evaluate(()=>localStorage.getItem('mock'))
    assert.doesNotMatch(persisted,/https|confirmation|private|Subscription confirmed/i)
    assert.match(persisted,/Metro Lab/)
    if(process.env.SHOTS)await popup.screenshot({path:'../work/popup.png',fullPage:true})
    await popup.click('#open')
    await popup.waitForSelector('#list .planrow')
    assert.match(await popup.innerText('#list'),/Metro Lab/)
    await popup.click('#list .planrow')
    await popup.click('#remove');await popup.click('#remove')
    await popup.waitForSelector('#list .empty')
    assert.equal(await popup.evaluate(()=>localStorage.getItem('mock')),'{}')
    for(const action of ['dashboard','moneyguard','scan','add']){
      await popup.goto('https://subguard.test/index.html#'+action)
      await popup.reload()
      const target={dashboard:'#workspace',moneyguard:'#mg',scan:'#reader',add:'#editor'}[action]
      await popup.waitForSelector(target)
      if(action==='scan'||action==='add')await popup.click('#close')
      assert.equal(await popup.locator('footer .portal-link').getAttribute('href'),require('../site.config.json').origin+'/')
    }
    assert.deepEqual(errors,[])
    console.log('PASS  Shipped modules with simulated extension APIs, real DOM extraction, blocked tab handling, CSP, review before save, reload, removal')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e,errors);process.exitCode=1})
