import {classify,enabled} from './classify.js'
import assert from 'node:assert/strict'
assert(enabled,'请先配置钥匙串')
for(const [s,k] of [['帮我点一份外卖','unsupported'],['帮我弄一下','unclear'],['播放电影再创建会议','multiple'],['开一个腾讯会议','meeting'],['来部院线新片的先导片瞧瞧','movie'],['帮我预约明天的会议','otherMeeting']]){
 const r=await classify(s)
 console.log(r.source,r.kind)
 assert.equal(r.source,'DeepSeek')
 assert.equal(r.kind,k)
}
