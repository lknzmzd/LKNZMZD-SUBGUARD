// Isolated content script. The page can see availability, never saved plan data.
;(()=>{
  const rule=chrome.runtime.getManifest().content_scripts[0].matches[0]
  if(top!==window || location.origin+'/*'!==rule || location.pathname!=='/' ||
      !document.querySelector('[data-subguard-home="1"]'))return
  const badge=document.documentElement
  const allowed=['dashboard','moneyguard','scan','add']
  let pending=false
  window.addEventListener('click',async event=>{
    if(!event.isTrusted||event.button!==0||location.pathname!=='/'||!(event.target instanceof Element))return
    const button=event.target.closest('button[data-sg-open]')
    if(!button||!button.closest('[data-subguard-home="1"]'))return
    const action=button.dataset.sgOpen
    if(!allowed.includes(action))return
    event.preventDefault()
    event.stopImmediatePropagation()
    if(pending)return
    pending=true
    try{
      const answer=await chrome.runtime.sendMessage({type:'subguard.open',action})
      if(!answer?.opened)throw Error()
      document.dispatchEvent(new Event('sg-opened'))
    }catch{
      delete badge.dataset.sgReady
      document.dispatchEvent(new Event('sg-unavailable'))
    }finally{pending=false}
  },true)
  badge.dataset.sgReady='1'
  document.dispatchEvent(new Event('sg-ready'))
})()
