import test from 'node:test'
import assert from 'node:assert/strict'
import {intent} from './actions.js'
for(const [kind,items] of Object.entries({movie:['帮我找一部最近热门的电影，播放它的预告片','想看热门电影','播放电影预告片'],meeting:['帮我创建一个腾讯会议','开个腾讯会议','发起快速会议'],unknown:['加入腾讯会议1234','不要开会','预约会议','播放电影再开会','明天开个会','删除文件','如何创建会议']})){
 for(const item of items)test(item,()=>assert.equal(intent(item),kind))
}
import {joinRequest,videoTitle} from './requests.js'
test('指定片名',()=>{
 assert.equal(videoTitle('播放猪猪侠'),'猪猪侠')
 assert.equal(videoTitle('帮我播放《流浪地球》的预告片'),'流浪地球')
 assert.equal(videoTitle('帮我找一部热门电影，播放它的预告片'),'')
 assert.equal(videoTitle('不要播放猪猪侠'),'')
})
test('按号入会，防止误操作',()=>{
 assert.equal(joinRequest('加入腾讯会议，会议号 123 456 789').code,'123456789')
 assert.equal(joinRequest('加入腾讯会议 1234').kind,'missingCode')
 assert.equal(joinRequest('不要加入会议123456789').kind,'unsupported')
 assert.equal(joinRequest('播放猪猪侠再加入会议123456789').kind,'multiple')
 assert.equal(joinRequest('帮我创建腾讯会议'),null)
})
