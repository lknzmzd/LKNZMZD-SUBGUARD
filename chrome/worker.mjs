import {savedPlans,badgeCount} from './storage.mjs'
async function refresh(){
  const n=badgeCount(await savedPlans())
  await chrome.action.setBadgeBackgroundColor({color:'#5642cd'})
  await chrome.action.setBadgeText({text:n>99?'99+':n?String(n):''})
  await chrome.action.setTitle({title:n?'SubGuard · '+n+' plan(s) with dates in the next 3 days':'SubGuard'})
}
async function initialize(){
  await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})
  if(!await chrome.alarms.get('check-dates')) await chrome.alarms.create('check-dates',{periodInMinutes:30})
  await refresh()
}
chrome.runtime.onInstalled.addListener(initialize)
chrome.runtime.onStartup.addListener(initialize)
chrome.storage.onChanged.addListener((_,area)=>{if(area==='local')refresh()})
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='check-dates')refresh()})
initialize().catch(()=>chrome.action.setBadgeText({text:'!'}))

import {resolveLaunch} from './launch.mjs'
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  const url=resolveLaunch(message,sender,chrome.runtime)
  if(!url)return false
  chrome.tabs.create({url}).then(()=>reply({opened:true}),()=>reply({opened:false}))
  return true
})
