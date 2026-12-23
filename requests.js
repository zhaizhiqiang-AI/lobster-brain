export function joinRequest(raw){
 const s=raw.normalize('NFKC').trim()
 if(!/加入|进入|参加|入会/.test(s)||!/会议|入会/.test(s))return null
 if(/播放|电影|创建|发起|再开/.test(s))return {kind:'multiple'}
 if(!/^(?:请|现在|马上|帮我|给我|我要|我想|替我|直接|立即|一下|\s)*(?:加入|进入|参加|入会)(?:一下|这个|一个|腾讯会议|会议|号|码|为|是|ID|id|[\s,:。!，]|[\d-])*[吧。!]?$/u.test(s))return {kind:'unsupported'}
 const id=s.match(/\d(?:[ -]*\d)*/g)
 const code=id?.[0].replace(/[ -]/g,'')
 if(id?.length!==1||!/^\d{9,10}$/.test(code))return {kind:'missingCode'}
 return {kind:'join',code}
}
export function videoTitle(raw){
 const s=raw.trim()
 if(/不要|取消|停止|关闭|怎么|如何|会议|开会|别放|不想|不要放|别播|不播放|先别|然后|接着/.test(s))return ''
 const title=s.match(/《([^》]+)》/)?.[1]||s.match(/(?:播放|我想看|我要看|帮我放|给我放|想看|点播|放一下|^放|^看)\s*(.+)/)?.[1]
 if(!title)return ''
 const q=title.replace(/^(?:一下|一部|个|一个|动画片|电影|视频|一集|一段|哔哩哔哩|B站|\s)+/ig,'').replace(/(?:的?相关视频|的?视频|的?预告片?|的?先导片|吧|。|！|!|\s)+$/g,'').trim()
 if(!q||/热门|最近|好看|热映|随便|推荐|它的|它|这部|院线|大片|电影|预告片|火的|新片|一部|一下/.test(q)||q.length>50)return ''
 return q
}
