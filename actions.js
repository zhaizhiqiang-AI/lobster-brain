import {stop} from './player.js'
export {movie,stop} from './player.js'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
const exec=promisify(execFile)
export function intent(s){
 if(/不要|不想|别|取消|关闭|退出|结束|预约|加入|参加|进入|明天|后天|定时|邀请|共享|怎么|如何|能否|删除|支付|[0-9]点/.test(s))return 'unknown'
 const m=/会议|开会|开个会|开场会|开一个会/.test(s),v=/电影|影片|预告|大片|热映|热门视频/.test(s)
 if(m&&v)return 'unknown'
 if(m&&/创建|发起|快速会议|开|新建|建个|建一|拉个|搞个/.test(s))return 'meeting'
 if(v&&/播放|看|放|搜|找|推荐|热门|热映|来一/.test(s))return 'movie'
 return 'unknown'
}
export async function meeting(step){
 await stop()
 step('打开腾讯会议，检查登录和在会状态')
 await exec('/usr/bin/open',['-a','TencentMeeting'])
 await delay(1600)
 step('检查快速会议入口，等待客户端返回会议号')
 try{
 const {stdout}=await exec('./meeting',['start'],{timeout:26000})
 const id=stdout.trim()
 if(!/^\d{3}[ -]?\d{3}[ -]?\d{3,4}$/.test(id))throw Error()
 return {title:'腾讯会议已创建',detail:'会议号  '+id,id}
 }catch(e){throw Error(e.stdout?.trim()||'没有确认会议状态，请检查 Mac 上的腾讯会议。')}
}
export async function joinMeeting(step,code){
 if(!/^\d{9,10}$/.test(code))throw Error('会议号格式错误')
 step('检查腾讯会议登录及在会状态')
 await exec('/usr/bin/open',['-a','TencentMeeting'])
 await delay(1500)
 try{
  await exec('./meeting',[],{timeout:7000})
  step('请求加入腾讯会议，在 Mac 上确认入会或输入密码')
  await exec('/usr/bin/open',['-a','TencentMeeting','wemeet://page/inmeeting?meeting_code='+code])
  const {stdout}=await exec('./meeting',['verify',code],{timeout:65000})
  if(stdout.trim()!==code)throw Error()
  return {title:'已加入腾讯会议',detail:'会议号  '+code,id:code}
 }catch(e){throw Error(e.stdout?.trim()||'未核实入会状态，请检查 Mac 客户端中的会议号、密码或等候室。')}
}
