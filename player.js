import {chromium} from 'playwright-core'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
const profile=join(homedir(),'Library','Application Support','LobsterBrain','BilibiliChrome')
let browser, active
async function openChrome(headless=false){
 if(browser)return browser
 const testing=headless||process.env.LOBSTER_TEST==='1'
 if(!testing)await mkdir(profile,{recursive:true,mode:0o700})
 const ctx=await chromium.launchPersistentContext(testing?'':profile,{
  channel:'chrome',headless,viewport:null,args:['--autoplay-policy=no-user-gesture-required']
 })
 browser=ctx
 ctx.on('close',()=>{if(browser===ctx){browser=null;active=null}})
 return ctx
}
export async function login(){
 const ctx=await openChrome()
 const page=ctx.pages().find(p=>p.url()==='about:blank'||p.url().startsWith('https://passport.bilibili.com/'))||await ctx.newPage()
 if(page.url()==='about:blank')await page.goto('https://passport.bilibili.com/login',{waitUntil:'domcontentloaded',timeout:16000})
 await page.bringToFront()
}

let generation=0
export async function stop(){
 active=null
 await browser?.close().catch(()=>{})
 browser=null
}
export async function player(command=null){
 const session=active
 if(!session||session.page.isClosed()||command&&command.session!==session.id)return null
 try{
 const state=await session.video.evaluate((v,{cmd,path})=>{
  if(location.hostname!=='www.bilibili.com'||location.pathname!==path||!v.isConnected||!Number.isFinite(v.duration)||!v.duration)return null
  switch(cmd?.op){
   case 'pause':v.pause();break
   case 'play':if(v.ended)v.currentTime=0;v.play().catch(()=>{});break
   case 'seek':v.currentTime=Math.max(0,Math.min(cmd.time,v.duration));break
   case 'back':v.currentTime=Math.max(0,v.currentTime-10);break
   case 'forward':v.currentTime=Math.min(v.duration,v.currentTime+10);break
  }
  return {time:v.currentTime,duration:v.duration,paused:v.paused,ended:v.ended}
 },{cmd:command,path:session.path})
 return state&&active===session?{...state,session:session.id,name:session.name}:null
 }catch{return null}
}
export async function movie(step,headless=false,title='',trailer=false){
 await stop()
 const query=title?title+(trailer?' 预告片':''):'电影 定档预告'
 step('打开 Chrome，在哔哩哔哩搜索「'+query+'」')
 const ctx=await openChrome(headless)
 const page=ctx.pages()[0]||await ctx.newPage()
 page.setDefaultTimeout(8500)
 const go=url=>page.goto(url,{waitUntil:'domcontentloaded',timeout:16000})
 let hits=[]
 try{
  await go('https://search.bilibili.com/all?keyword='+encodeURIComponent(query))
  const links=page.locator('a[href*="/video/BV"] h3')
  await links.first().waitFor({state:'attached'})
  hits=await links.evaluateAll((nodes,{title,trailer})=>{
   const seen=new Set(),results=[]
   for(const h of nodes){
    const url=h.closest('a').href,text=(h.title||h.textContent).trim()
    if(title){
     const norm=s=>s.toLowerCase().replace(/[\s《》·:：，。！？、-]/g,'')
     if(!/^https:\/\/www\.bilibili\.com\/video\/BV\w+\//.test(url)||seen.has(url)||!norm(text).includes(norm(title)))continue
     if(trailer&&!/预告|先导|宣传片/.test(text))continue
     const author=h.closest('.bili-video-card')?.querySelector('.bili-video-card__info--author')?.textContent||''
     const rank=(author.includes(title)||author.includes('官方')?10:0)+(/正片|第0?1集|合集|全集/.test(text)?3:0)-(/解说|鬼畜|恶搞|混剪|吐槽|二创|盘点/.test(text)?6:0)
     seen.add(url)
     results.push({name:title,text,url,views:rank})
     continue
    }
    const name=text.match(/《([^》]{1,42})》/)?.[1]
    if(!/^https:\/\/www\.bilibili\.com\/video\/BV\w+\//.test(url)||!name||seen.has(name))continue
    if(!/预告|宣传片/.test(text)||/R级|R 级|血腥|重口|恐怖|惊悚|色情|暴力|解说|解析|混剪|反应|合集|盘点|自制|电视剧|游戏|剧集|网剧|第\d+集/.test(text))continue
    const count=h.closest('.bili-video-card')?.querySelector('.bili-video-card__stats--item')?.textContent||''
    const views=(parseFloat(count)||0)*(count.includes('万')?10000:count.includes('亿')?1e8:1)
    seen.add(name)
    results.push({name,text,url,views})
   }
   return results.sort((a,b)=>b.views-a.views).slice(0,3)
  },{title,trailer})
 }catch{}
 if(!hits.length)throw Error(title?'未找到与「'+query+'」匹配的 B 站视频，请检查片名或登录状态。':'未找到合适的预告片，请检查 B 站搜索页或网络后重试。')
 for(const hit of hits){
  const {name}=hit
  try{
   step('在 B 站播放《'+name+'》'+(title&&!trailer?'相关视频':'预告片')+'，验证播放进度')
   await go(hit.url)
   await page.bringToFront()
   const video=await page.waitForFunction(named=>{
    const v=[...document.querySelectorAll('video,bwp-video')].filter(v=>v.clientWidth>240&&Number.isFinite(v.duration)&&v.duration>1&&(named||v.duration<600)).sort((a,b)=>b.clientWidth-a.clientWidth)[0]
    if(!v)return false
    const now=performance.now()
    if(!v.lobsterProbe){
     v.scrollIntoView({block:'center'})
     v.lobsterProbe={start:v.currentTime,last:0,since:now}
    }
    const state=v.lobsterProbe
    if(v.paused&&!v.ended&&now-state.last>1800){
     state.last=now
     v.play().catch(()=>{})
    }
    if(!v.paused&&!v.ended&&v.currentTime>state.start+1&&now-state.since>1200)return v
    return false
   },!!title,{polling:250,timeout:14500})
   active={page,video,id:++generation,path:new URL(page.url()).pathname,name}
   return {title:'已在哔哩哔哩播放《'+name+'》',detail:hit.text}
  }catch(e){console.warn('播放检查',await page.evaluate(()=>[...document.querySelectorAll('video,bwp-video')].map(v=>[v.duration,v.currentTime,v.paused,v.readyState,v.error?.code])).catch(()=>null),e.message.split('\n')[0]);if(page.isClosed())break}
 }
 throw Error('未能验证播放。请在 Mac 的 B 站播放窗口完成登录或验证后重试。')
}
