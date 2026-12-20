import {test} from 'node:test'
import assert from 'node:assert/strict'
import {today} from '../chrome/core.mjs'
test('worker creates one alarm and updates the badge on change and alarm',async()=>{
  let raw={},timer=null,badge=null,restricted=false
  const event=()=>({addListener(cb){this.fire=cb}})
  globalThis.chrome={
    runtime:{onMessage:event(),onInstalled:event(),onStartup:event()},
    storage:{local:{get:async()=>raw,setAccessLevel:async x=>{restricted=x.accessLevel==='TRUSTED_CONTEXTS'}},onChanged:event()},
    alarms:{get:async()=>timer,create:async(name,info)=>{assert.equal(timer,null);timer={name,...info}},onAlarm:event()},
    action:{setTitle:async()=>{},setBadgeBackgroundColor:async()=>{},setBadgeText:async({text})=>{badge=text}}
  }
  const done=()=>new Promise(resolve=>setImmediate(resolve))
  try{
    await import('../chrome/worker.mjs')
    await done()
    assert.ok(restricted)
    assert.equal(badge,'')
    assert.deepEqual(timer,{name:'check-dates',periodInMinutes:30})
    raw={'sg.v1.abc':{id:'abc',name:'Test',kind:'paid',cycle:'monthly',cents:1000,unit:'EUR',charge:today(),end:'',cancel:'',before:false}}
    chrome.storage.onChanged.fire({},'local')
    await done()
    assert.equal(badge,'1')
    raw={}
    chrome.alarms.onAlarm.fire(timer)
    await done()
    assert.equal(badge,'')
    await chrome.runtime.onStartup.fire()
  } finally {delete globalThis.chrome}
})
