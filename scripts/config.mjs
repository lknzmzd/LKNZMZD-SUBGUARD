import {readFileSync} from 'node:fs'
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)))
export const config=json('site.config.json')
export const manifest=json('chrome/manifest.json')
for(const [field,value] of Object.entries(config)){
  const url=new URL(value)
  if(!['origin','portfolio'].includes(field)||value!==url.origin+(field==='origin'?'':'/')||
     url.protocol!=='https:'||url.port||!/^([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/.test(url.hostname)||
     /\.(pages\.dev|workers\.dev)$/.test(url.hostname))throw Error('Use an exact HTTPS production hostname in site.config.json')
}
if(!config.origin||!config.portfolio)throw Error('Missing website setting')
if(json('package.json').version!==manifest.version)throw Error('Version mismatch')
manifest.content_scripts=[{matches:[config.origin+'/*'],js:['portal.js'],run_at:'document_idle',all_frames:false,world:'ISOLATED'}]
