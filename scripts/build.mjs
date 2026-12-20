import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {symbols,waves} from './icons.mjs'
import {config,manifest} from './config.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const put=(p,content)=>writeFileSync('dist/'+p,content)
const version=manifest.version
const modules=['core.mjs','scan.mjs','storage.mjs','moneyguard/src/engine.mjs','moneyguard/src/importer.mjs','moneyguard/src/app.mjs','app.mjs']
for(const p of ['dist/extension/icons','dist/extension/moneyguard/src'])mkdirSync(p,{recursive:true})
const shipped=[...modules,'app.css','portal.js','launch.mjs','worker.mjs',...[16,32,48,128].map(n=>'icons/'+n+'.png')]
export const chromeFiles=[...shipped,'manifest.json','index.html','popup.html']
for(const p of shipped)copyFileSync('chrome/'+p,'dist/extension/'+p)
put('extension/manifest.json',JSON.stringify(manifest,null,2)+'\n')
const website='<a class="portal-link" href="'+config.origin+'/" target="_blank" rel="noopener noreferrer">Website <svg class="glyph" aria-hidden="true"><use href="#i-external"/></svg></a>'
const layout=read('scripts/layout.html').replace('<!--MARK-->',read('scripts/mark.svg')).replace('<!--ICONS-->',symbols).replace('<!--WAVES-->',waves())
const view=mode=>layout.replaceAll('<!--WEBSITE-->',mode==='demo'?'':website).replace('class="MODE"','class="'+mode+'"').replace('<!--MONEYGUARD-->',()=>mode==='popup'?'':read('scripts/moneyguard.html'))
put('extension/index.html',view('dashboard'))
put('extension/popup.html',view('popup'))
const script=modules.map(m=>read('chrome/'+m).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const demo=view('demo').replace('<link rel="stylesheet" href="app.css">',()=>'<style>'+read('chrome/app.css')+'</style>').replace('<script type="module" src="app.mjs"></script>',()=>'<script type="module">\n'+script+'\n</script>')
put('LKNZMZD-SubGuard-'+version+'-Demo.html',demo)
console.log('Built v'+version+' in dist/extension and a standalone demo.')

export {view,script,version}
