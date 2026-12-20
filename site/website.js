;(()=>{
  const byId=id=>document.getElementById(id)
  const install=byId('install-dialog')
  const offline=location.protocol==='file:'
  const supported=location.origin==='{{ORIGIN}}'&&location.pathname==='/'
  const landing=byId('homePage')
  const demos=['#demo','#money-demo','#scan-demo','#add-demo']
  const routes={moneyguard:'#money-demo',dashboard:'#demo',scan:'#scan-demo',add:'#add-demo'}
  const status=()=>{
    const ready=supported&&document.documentElement.dataset.sgReady==='1'
    byId('connected').classList.toggle('ready',ready)
    byId('connection-text').textContent=ready?'Extension connected':supported?'Requires the Chrome extension':offline?'Offline preview · Demo available':'Preview site · Demo available'
  }
  function guide(action){
    byId('sample-action').href=routes[action]||'#demo'
    byId('launch-text').textContent=supported?'Install SubGuard in this Chrome profile to use your private workspace. If installed, check site access and reload this page.':'This preview opens sample data only. Private tools open from {{ORIGIN}} once the website is deployed and the extension is installed.'
    if(!install.open)install.showModal()
  }
  for(const btn of document.querySelectorAll('button[data-sg-open]'))btn.onclick=()=>guide(btn.dataset.sgOpen)
  byId('dismiss').onclick=()=>install.close()
  document.addEventListener('sg-ready',status)
  document.addEventListener('sg-unavailable',()=>{status();guide()})
  document.addEventListener('sg-opened',()=>{status();byId('connection-text').textContent='Opened in a new tab';setTimeout(status,2400)})
  status()
  const date=new Date()
  date.setDate(date.getDate()+2)
  byId('cutoff').textContent=date.toLocaleDateString('en-GB',{day:'numeric',month:'short'})
  byId('reload').onclick=()=>location.reload()
  byId('copy-address').onclick=async()=>{
    try{
      await navigator.clipboard.writeText('chrome://extensions')
      byId('copy-address').querySelector('code').textContent='Address copied'
      setTimeout(()=>{byId('copy-address').querySelector('code').textContent='chrome://extensions'},1800)
    }catch{
      const range=document.createRange()
      range.selectNodeContents(byId('copy-address').querySelector('code'))
      const s=window.getSelection()
      s.removeAllRanges()
      s.addRange(range)
      byId('copy-address').title='Copy the selected address'
    }
  }
  function route(){
    const hash=location.hash
    const inDemo=demos.includes(hash)
    if(install.open)install.close()
    if(byId('dialog').open)byId('dialog').close()
    landing.hidden=inDemo
    byId('demoPage').hidden=!inDemo
    document.title=inDemo?'SubGuard demo · Sample data':'SubGuard · Subscription tracker for Chrome'
    if(inDemo){
      byId(hash==='#money-demo'?'money':'overview').click()
      if(hash==='#money-demo'){byId('demo').click();byId('analyze').click()}
      if(hash==='#scan-demo'){byId('paste').click();byId('example').click()}
      if(hash==='#add-demo')byId('add').click()
      window.scrollTo(0,0)
      return
    }
    const id=hash.slice(1)
    if(id==='privacy-info')byId(id).open=true
    if(['faq','setup','tools','privacy-info'].includes(id))byId(id).scrollIntoView()
    else window.scrollTo(0,0)
  }
  for(const a of install.querySelectorAll('a'))a.onclick=()=>install.close()
  for(const link of document.querySelectorAll('a[href="#privacy-info"]'))link.addEventListener('click',()=>{byId('privacy-info').open=true})
  window.addEventListener('hashchange',route)
  route()
})()
