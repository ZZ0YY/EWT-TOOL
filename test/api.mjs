import test from 'node:test'
import assert from 'node:assert/strict'
import {readPaper,parsePaper} from '../src/services/paperApi.ts'

const base='https://mock.invalid'
const questions=[{id:1,obj:true,ans:[1,'C']},{id:'1',obj:false}]
const data={paper_id:'试卷',v:1,question_count:2,questions}
let req
function mock(status,response,responseHeaders=''){
  globalThis.GM_xmlhttpRequest = options=>{
    req=options
    options.onload({status,response,responseHeaders})
  }
}
test('anonymous cache lookup',async()=>{
  mock(200,data)
  assert.deepEqual(await readPaper(base,'试卷'),questions)
  assert.equal(req.url,base+'/api/external/v1/cache/'+encodeURIComponent('试卷'))
  assert.equal(req.anonymous,true)
  assert.equal(req.redirect,'error')
  assert.deepEqual(req.headers,{Accept:'application/json'})
  assert.equal(req.timeout,10000)
})
test('cache miss and explicit solve',async()=>{
  mock(404,{error:'not_found'})
  assert.equal(await readPaper(base,'x'),null)
  mock(200,data)
  await readPaper(base,'试卷','mock-key',{homeworkId:7,token:'mock-token'})
  assert.equal(req.headers.Authorization,'Bearer mock-key')
  assert.equal(req.headers['X-EWT-Token'],'mock-token')
  assert.equal(req.timeout,90000)
  assert.equal(new URL(req.url).search,'?homework_id=7')
})
test('reject invalid inputs before transport',async()=>{
  let calls=0
  globalThis.GM_xmlhttpRequest=()=>{calls++;throw Error()}
  for(const id of ['..','a/b','a b','x'.repeat(129)]) await assert.rejects(readPaper(base,id))
  await assert.rejects(readPaper('','x'))
  await assert.rejects(readPaper(base,'x','',{homeworkId:1,token:'t'}))
  await assert.rejects(readPaper(base,'x','k',{homeworkId:0,token:'t'}))
  assert.equal(calls,0)
})
test('malformed responses',()=>{
  for(const patch of [{v:2},{paper_id:'x'},{question_count:3},{questions:[questions[0],questions[0]]},
    {questions:[{id:1,obj:true,ans:[]},questions[1]]}])
    assert.throws(()=>parsePaper({...data,...patch},'试卷'))
})
test('auth errors and cooldown',async()=>{
  mock(401,{error:'ewt_token_invalid'})
  await assert.rejects(readPaper(base,'x'),/重新登录/)
  mock(429,{error:'rate_limited'},'Retry-After: 33')
  await assert.rejects(readPaper(base,'x'),/33 秒/)
  mock(200,data)
  await assert.rejects(readPaper(base,'试卷'),/33 秒/)
})
