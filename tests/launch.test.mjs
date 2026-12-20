import {test} from 'node:test'
import assert from 'node:assert/strict'
import {manifest,config} from '../scripts/config.mjs'
import {resolveLaunch} from '../chrome/launch.mjs'
const runtime={id:'local',getManifest:()=>manifest,getURL:p=>'chrome-extension://local/'+p}
const sender={id:'local',frameId:0,tab:{id:123},origin:config.origin,url:config.origin+'/#tools'}
const msg={type:'subguard.open',action:'dashboard'}
test('the only automatically injected content script has one exact first-party host',()=>{
  assert.deepEqual(manifest.content_scripts,[{matches:[config.origin+'/*'],js:['portal.js'],run_at:'document_idle',all_frames:false,world:'ISOLATED'}])
  assert.ok(!manifest.externally_connectable&&!manifest.host_permissions&&!manifest.web_accessible_resources)
})
test('launcher maps the four actions to fixed extension URLs',()=>{
  for(const action of ['dashboard','scan','add','moneyguard']){
    assert.equal(resolveLaunch({...msg,action},sender,runtime),'chrome-extension://local/index.html#'+action)
  }
})
test('launcher rejects previews, wrong origins, paths, subframes and other senders',()=>{
  for(const change of [{origin:'null'},{url:'http://'+new URL(config.origin).host},{url:'https://demo.pages.dev'},{url:config.origin+'.invalid/'},{url:config.origin+'/user-data'},{frameId:1},{id:'other'},{tab:{}},{url:'invalid'},{url:'data:text/html,test'}]){
    assert.equal(resolveLaunch(msg,{...sender,...change},runtime),undefined)
  }
})
test('launcher rejects unknown routes, payloads and navigation parameters',()=>{
  for(const m of [undefined,{},null,{...msg,url:'https://example.com'},{...msg,raw:'text'},{...msg,type:'other'},{...msg,action:'__proto__'},{...msg,action:'../worker.mjs'},{...msg,action:'https://example.org'}]){
    assert.equal(resolveLaunch(m,sender,runtime),undefined)
  }
})
