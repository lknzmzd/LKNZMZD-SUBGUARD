import {view,script,version,chromeFiles} from './build.mjs'
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {config} from './config.mjs'
import {waves} from './icons.mjs'
import {archive} from './zip.mjs'
const read=f=>readFileSync(f,'utf8')
const write=(f,data)=>writeFileSync('dist/'+f,data)
const prefix='LKNZMZD-SubGuard-'+version
const file=prefix+'-Chrome.zip'
const chrome=archive('dist/extension',chromeFiles)
const digest=createHash('sha256').update(chrome).digest('hex')+'  '+file+'\n'
const release='downloads/'+file
write(file,chrome)
rmSync('dist/site',{force:true,recursive:true})
mkdirSync('dist/site/downloads',{recursive:true})
const subst=s=>s.replaceAll('{{VERSION}}',version).replaceAll('{{FILENAME}}',file)
  .replaceAll('{{PORTFOLIO}}',config.portfolio).replaceAll('{{ORIGIN}}',config.origin)
const template=view('demo').replace('<body class="demo">','<body class="demo website">')
  .replace('<title>SubGuard · LKNZMZD</title>','<meta name="description" content="Track subscriptions and free trials in Chrome. Check recurring charges with MoneyGuard and keep saved plans in your browser."><title>SubGuard · Subscription tracker for Chrome</title>')
  .replace('<header class="topbar">','<!--HOME--><div id="demoPage" hidden><div id="demo-strip"><a href="#home"><i data-icon="back"></i>Back to website</a><span>Demo session · Use fictional data only. Changes reset on reload.</span></div><header class="topbar">')
  .replace('<script type="module" src="app.mjs"></script>','</div><!--JS-->')
  .replace('<h2 id="import-title">Import a bank statement</h2>','<h2 id="import-title">Explore a sample statement</h2>')
  .replace(/Use a UTF-8 CSV.*?fictional debits\./,'Try fictional charges here. Open MoneyGuard in the extension to review your own statement.')
  .replace('<div class="settings"><label>Statement file<input','<div class="settings" hidden><label>Statement file<input disabled')
const home=subst(read('site/home.html')).replace('<!--WEBMARK-->',read('scripts/mark.svg').replaceAll('mark','webmark')).replace('<!--WEBWAVES-->',waves().replaceAll('id="wave"','id="webwave"').replaceAll('url(#wave)','url(#webwave)'))
const css=read('chrome/app.css')+'\n'+read('site/web.css')
const js=script+'\n'+subst(read('site/website.js'))
const page=(offline=false)=>template.replace('<!--HOME-->',()=>home.replaceAll('{{DOWNLOAD}}',offline?'data:application/zip;base64,'+chrome.toString('base64'):'/'+release))
  .replace(' download="'+file+'"',offline?' download="'+file+'"':'')
  .replace('<link rel="stylesheet" href="app.css">',()=>offline?'<style>'+css+'</style>':'<link rel="icon" href="/icon.png"><link rel="stylesheet" href="/site.css">')
  .replace('<!--JS-->',()=>offline?'<script type="module">\n'+js+'\n</script>':'<script type="module" src="/site.js"></script>')
const files={'index.html':page(),'icon.png':readFileSync('chrome/icons/128.png'),'site.css':css,'site.js':js,
  '_headers':read('site/_headers'),'404.html':read('site/404.html'),[release]:chrome,[release+'.sha256']:digest}
for(const [f,data] of Object.entries(files))write('site/'+f,data)
write(prefix+'-Website.html',page(true))
write(prefix+'-Cloudflare.zip',archive('dist/site',Object.keys(files)))
console.log('Cloudflare website built in dist/site with Chrome ZIP and SHA-256 checksum.')
