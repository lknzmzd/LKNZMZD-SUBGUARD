const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {origin}=require('../site.config.json')
const {version}=require('../package.json')
const root=path.resolve('dist/site')
const prefix='LKNZMZD-SubGuard-'+version
const zip=fs.readFileSync('dist/'+prefix+'-Chrome.zip')
const manifest=require('../dist/extension/manifest.json')
const csp=fs.readFileSync(root+'/_headers','utf8').match(/Content-Security-Policy: (.+)/)[1]
const checks=[]
const events=[]
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true})
 try{
  const pg=await browser.newPage()
  pg.setDefaultTimeout(4500)
  pg.on('pageerror',err=>checks.push(err.message))
  pg.on('console',m=>{if(m.type()==='error')checks.push(m.text())})
  await pg.route(/^https?:/,async r=>{
    const url=new URL(r.request().url())
    const file=url.pathname==='/'?'index.html':url.pathname.slice(1)
    if(![origin,'https://build.pages.dev'].includes(url.origin)||file.includes('..')||!fs.existsSync(root+'/'+file)){
      checks.push('Unexpected request '+url.href)
      return r.abort()
    }
    const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.zip':'application/zip'}[path.extname(file)]
    return r.fulfill({path:root+'/'+file,contentType:mime,headers:{'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff',...(file.endsWith('.zip')?{'Content-Disposition':'attachment'}:{})}})
  })
  async function checkDownload(){
    const wait=pg.waitForEvent('download')
    await pg.click('#setup a.cta')
    const d=await wait
    assert.equal(d.suggestedFilename(),prefix+'-Chrome.zip')
    assert.deepEqual(fs.readFileSync(await d.path()),zip)
  }
  async function mockExtension(){
    await pg.evaluate(m=>{
      window.sent=[]
      window.chrome=window.chrome||{}
      window.chrome.runtime={getManifest:()=>m,sendMessage:async msg=>{
        window.sent.push(msg)
        return {opened:true}
      }}
    },manifest)
    await pg.evaluate(fs.readFileSync('dist/extension/portal.js','utf8'))
  }
  await pg.goto(pathToFileURL(path.resolve('dist/'+prefix+'-Website.html')).href)
  await checkDownload()
  await pg.click('.intro a[href="#demo"]')
  await pg.waitForSelector('#demoPage:not([hidden])')
  assert.equal(await pg.innerText('#monthly'),'€49.97')
  await pg.click('#demo-strip a')
  await pg.waitForSelector('.launch')
  await pg.click('[data-sg-open="scan"]')
  await pg.click('#sample-action')
  await pg.waitForSelector('#reader')
  assert.match(await pg.inputValue('#source'),/Studio Plus/)
  await pg.click('#close')
  console.log('PASS  Offline standalone download, embedded demo and scanner example')
  await pg.goto('https://build.pages.dev/')
  await mockExtension()
  assert.match(await pg.innerText('#connected'),/Preview/)
  await pg.click('.launch')
  await pg.waitForSelector('#install-dialog')
  assert.deepEqual(await pg.evaluate(()=>window.sent),[])
  await pg.click('#dismiss')
  await pg.goto(origin+'/')
  assert.ok(await pg.evaluate(()=>new Set(Array.from(document.querySelectorAll('[id]'),n=>n.id)).size===document.querySelectorAll('[id]').length))
  await checkDownload()
  for(const width of [320,375,430,768,805,1024,1280,1600]){
    await pg.setViewportSize({width,height:840})
    assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'website overflow '+width)
  }
  await pg.click('[data-sg-open="moneyguard"]')
  await pg.click('#sample-action')
  await pg.waitForSelector('#matchPanel')
  assert.match(await pg.innerText('#mgBody'),/Price matches/)
  assert.ok(!await pg.isVisible('#file'))
  await pg.click('#demo-strip a')
  await pg.click('.web-links [href="#privacy-info"]')
  await pg.waitForSelector('#privacy-info[open]')
  // The destination is always in the DOM. Wait for the site's hashchange
  // handler to run, so a pending navigation cannot close the next dialog.
  await pg.evaluate(()=>{
    window.setupNavigationDone=false
    window.addEventListener('hashchange',function navigated(event){
      if(new URL(event.newURL).hash!=='#setup')return
      window.setupNavigationDone=true
      window.removeEventListener('hashchange',navigated)
    })
  })
  await pg.click('.intro a[href="#setup"]')
  await pg.waitForFunction(()=>window.setupNavigationDone)
  assert.ok(await pg.isVisible('#copy-address'))
  console.log('PASS  Cloudflare assets under CSP, setup, ZIP, fallback, 8 widths, MoneyGuard demo and privacy')
  await mockExtension()
  assert.match(await pg.innerText('#connected'),/connected/)
  await pg.evaluate(()=>document.querySelector('.launch').click())
  assert.deepEqual(await pg.evaluate(()=>window.sent),[])
  await pg.click('#dismiss')
  for(const action of ['dashboard','scan','add','moneyguard']){
    await pg.click('.tool-grid [data-sg-open="'+action+'"]')
    events.push({type:'subguard.open',action})
  }
  assert.deepEqual(await pg.evaluate(()=>window.sent),events)
  assert.ok(!await pg.isVisible('#install-dialog'))
  assert.deepEqual(checks,[])
  console.log('PASS  Simulated browser APIs, trusted button clicks, 4 whitelisted messages, no third-party network')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e,checks);process.exitCode=1})
