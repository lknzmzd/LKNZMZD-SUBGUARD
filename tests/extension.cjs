// Requires a full Chromium build with support for loading unpacked extensions.
const {chromium}=require('playwright')
const {resolve,join}=require('node:path')
const {mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const assert=require('node:assert/strict')
const ext=resolve('dist/extension')
async function run(){
  const profile=mkdtempSync(join(tmpdir(),'subguard-e2e-'))
  let ctx
  try{
    ctx=await chromium.launchPersistentContext(profile,{
      channel:'chromium',executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,
      args:['--disable-extensions-except='+ext,'--load-extension='+ext]
    })
    ctx.setDefaultTimeout(10000)
    const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker')
    const base=new URL(worker.url()).host
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('chrome-extension://'+base+'/popup.html')
    await page.click('#miniPaste')
    await page.click('#example')
    await page.click('#reader .primary')
    assert.equal(await page.inputValue('#service'),'Studio Plus')
    await page.click('#save')
    await page.waitForSelector('#agenda .agenda-item')
    const plans=await worker.evaluate(()=>chrome.storage.local.get(null))
    assert.equal(Object.keys(plans).length,1)
    assert.equal(Object.values(plans)[0].name,'Studio Plus')
    assert.ok(await worker.evaluate(()=>chrome.alarms.get('check-dates')))
    await page.goto('chrome-extension://'+base+'/index.html')
    await page.waitForSelector('#list .planrow')
    await page.click('#money');await page.click('#demo');await page.click('#analyze')
    assert.match(await page.innerText('#mgBody'),/Studio Plus/)
    await page.click('#overview')
    await page.click('#list .planrow')
    await page.click('#remove');await page.click('#remove')
    await page.waitForSelector('#list .empty')
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.local.get(null)),{})
    const {origin}=require('../site.config.json')
    const site=await ctx.newPage()
    await site.route(/^https?:/,route=>{
      const url=new URL(route.request().url())
      const pathname=url.pathname==='/'?'/index.html':url.pathname
      if(url.origin!==origin||!['/index.html','/site.js','/site.css','/icon.png'].includes(pathname))return route.abort()
      return route.fulfill({path:resolve('dist/site'+pathname)})
    })
    await site.goto(origin+'/')
    await site.waitForSelector('html[data-sg-ready="1"]')
    for(const [action,target] of [['dashboard','#workspace'],['moneyguard','#mg'],['scan','#reader'],['add','#editor']]){
      await site.bringToFront()
      const opened=ctx.waitForEvent('page')
      await site.click('.tool-grid [data-sg-open="'+action+'"]')
      const child=await opened
      await child.waitForSelector(target)
      assert.ok(child.url().startsWith('chrome-extension://'+base+'/index.html'))
      await child.close()
    }
    assert.deepEqual(errors,[])
    console.log('PASS  Loaded unpacked MV3, alarm, real extension storage, popup document, dashboard and MoneyGuard')
  }finally{
    if(ctx)await ctx.close()
    rmSync(profile,{recursive:true,force:true})
  }
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
