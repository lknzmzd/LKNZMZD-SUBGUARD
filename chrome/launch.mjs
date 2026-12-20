const targets=new Map([
  ['dashboard','index.html#dashboard'],
  ['moneyguard','index.html#moneyguard'],
  ['scan','index.html#scan'],
  ['add','index.html#add']
])
export function resolveLaunch(msg,sender,runtime){
  if(!msg||msg.type!=='subguard.open'||!targets.has(msg.action)||Object.keys(msg).length!==2)return
  if(!sender||sender.id!==runtime.id||sender.frameId!==0||!Number.isInteger(sender.tab?.id))return
  const rule=runtime.getManifest().content_scripts[0].matches[0]
  try{
    const url=new URL(sender.url)
    if(url.protocol!=='https:'||url.origin+'/*'!==rule||url.pathname!=='/'||sender.origin!==url.origin)return
    return runtime.getURL(targets.get(msg.action))
  }catch{return}
}
