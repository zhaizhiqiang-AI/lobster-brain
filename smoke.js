import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
const srv=spawn(process.execPath,['server.js'],{env:{...process.env,LOBSTER_TEST:'1',PORT:'18798',NO_OPEN:'1'},stdio:['ignore','pipe','inherit']})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 p.on('pageerror',e=>console.error(e.message))
 await p.goto('http://127.0.0.1:18798/')
 await p.waitForSelector('#pair img[src]',{timeout:5000})
 const link=await p.evaluate(async()=>{const img=document.querySelector('img');await img.decode();if(!window.BarcodeDetector)return '';return (await new BarcodeDetector({formats:['qr_code']}).detect(img))[0]?.rawValue})
 console.log('QR decoded',!!link)
 if(link){
 const url=new URL(link)
 assert.equal((await fetch(url.origin+'/state')).status,401)
 await p.goto(link)
 }
 await p.waitForSelector('button:enabled',{timeout:4000})
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await p.screenshot({path:'/private/tmp/lob-ui.png'})
 await p.fill('#joinForm input','1234')
 await p.click('#joinForm button')
 await p.waitForSelector('.result.warn',{timeout:4000})
 assert.match(await p.locator('.result.warn').innerText(),/会议号/); console.log('invalid code blocked')
 if(process.env.TEST_TITLE){
  await p.fill('textarea','播放'+process.env.TEST_TITLE)
  await p.click('.hero button')
 }else await p.click('[data-q*="电影"]')
 await p.waitForSelector('.result:not(.bad):not(.warn)',{timeout:85000})
 console.log(await p.locator('.result').innerText())
 const state=()=>p.evaluate(async()=> (await (await fetch('/state',{headers})).json()).player)
 const wait=async check=>{for(let i=0;i<28;i++){const v=await state();if(v&&check(v))return v;await delay(250)}throw Error('控制验证超时 '+check+' '+JSON.stringify(await state()))}
 await p.tap('#toggle')
 const paused=await wait(v=>v.paused)
 await delay(1000)
 assert(Math.abs((await state()).time-paused.time)<0.5)
 await p.tap('[data-op=forward]')
 await wait(v=>Math.abs(v.time-paused.time-10)<0.6)
 await p.tap('[data-op=back]')
 await wait(v=>Math.abs(v.time-paused.time)<0.6)
 const bar=await p.locator('#seek').boundingBox()
 await p.touchscreen.tap(bar.x+bar.width/2,bar.y+bar.height/2)
 const mid=await wait(v=>Math.abs(v.time/v.duration-.5)<.03)
 console.log('pause, +/-10, seek',mid)
 await p.screenshot({path:'/private/tmp/remote-lob.png'})
 await p.tap('#toggle')
 await wait(v=>!v.paused&&v.time>mid.time+1)
 console.log('resume verified')
}finally{await b.close();srv.kill('SIGINT');await delay(500)}
