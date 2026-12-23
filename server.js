import {player,login} from './player.js'
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import qr from 'qrcode'
import {classify,enabled,messages} from "./classify.js"
import {movie,meeting,joinMeeting,stop} from './actions.js'
const port=Number(process.env.PORT||8796)
const token=randomBytes(24).toString('hex')
const nets=Object.entries(os.networkInterfaces()).flatMap(([n,a])=>a.map(i=>({...i,n})))
const ip=nets.find(i=>/^en\d+$/.test(i.n)&&i.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))?.address
const local='127.0.0.1:'+port
const lan=ip+':'+port
const pairing=ip?await qr.toDataURL('http://'+lan+'/#'+token,{width:320,margin:2}):null
const tasks=[]
// One-time local update with sanitized task summaries only.
if(fs.existsSync('.upgrade.json')){
 const rows=JSON.parse(fs.readFileSync('.upgrade.json','utf8'))
 fs.unlinkSync('.upgrade.json')
 tasks.push(...rows.slice(0,100))
}
let busy=false
async function run(t){
 busy=true
 const step=s=>t.steps.push(s)
 try{
 step('Mac 已收到指令')
 step(/加入|入会|进入|参加/.test(t.text)?'本地检查入会指令':enabled?'DeepSeek 正在理解指令':'本地规则识别中')
 const result=await classify(t.text)
 t.steps.pop()
 step(result.source+' · 已完成识别')
 t.kind=result.kind
 if(t.kind==='movie'){
  step(result.title?'识别为按片名播放':'识别为热门电影播放')
  t.result=await movie(step,false,result.title,result.trailer)
 }else if(t.kind==='meeting'){
  step('识别为创建快速会议')
  t.result=await meeting(step)
 }else if(t.kind==='join'){
  t.result=await joinMeeting(step,result.code)
 }else throw Error(messages[t.kind]||messages.unsupported)
 t.state='成功'
 }catch(e){t.state='失败';t.error=/[\u4e00-\u9fff]/.test(e.message)?e.message:'应用启动失败，请检查 Chrome 和腾讯会议是否已安装。'}
 finally{t.ms=Date.now()-t.start;busy=false}
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Frame-Options','DENY')
 function send(status,obj){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
 const host=req.headers.host
 const admin=host===local&&req.socket.remoteAddress==='127.0.0.1'
 if(!admin&&(!ip||host!==lan))return send(403,{})
 if(req.url==='/'&&req.method==='GET'){
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
 return res.end(fs.readFileSync('index.html'))
 }
 if(!admin&&req.headers.authorization!=='Bearer '+token)return send(401,{})
 if(req.url==='/state'&&req.method==='GET')return send(200,{tasks,busy,admin,enabled,player:await player(),pairing:admin?pairing:null})
 if(admin&&req.url==='/bili-login'&&req.method==='POST'&&req.headers.origin==='http://'+local&&req.headers['content-type']==='application/json'){
  if(busy)return send(409,{})
  busy=true
  try{await login();return send(200,{})}
  catch{return send(503,{})}
  finally{busy=false}
 }
 if(['/task','/player'].includes(req.url)&&req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'){
 try{
 let body=''
 for await(const part of req){body+=part;if(body.length>1200)return send(413,{})}
 const cmd=JSON.parse(body)
 if(req.url==='/player'){
  if(!['play','pause','back','forward','seek'].includes(cmd.op)||(cmd.op==='seek'&&!Number.isFinite(cmd.time)))return send(400,{})
  const state=await player(cmd)
  return send(state?200:409,state||{})
 }
 const text=cmd.text.trim()
 if(/sk-[\w-]{16,}/i.test(text))return send(400,{})
 if(!text||text.length>120)return send(400,{})
 if(busy)return send(409,{})
 const t={text,start:Date.now(),steps:[],state:'执行中'}
 tasks.unshift(t);tasks.splice(100)
 run(t)
 return send(202,{})
 }catch{return send(400,{})}
 }
 send(404,{})
})
server.on('error',e=>{if(e.code==='EADDRINUSE')execFile('open',['http://'+local]);else console.error(e.message)})
server.listen(port,'0.0.0.0',()=>{
 console.log('龙虾脑正在运行  http://'+local+'   按 Control+C 停止')
 if(!process.env.NO_OPEN)execFile('open',['http://'+local])
})
process.on('SIGINT',async()=>{await stop();process.exit()})
