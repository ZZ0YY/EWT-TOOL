import test from "node:test"
import assert from "node:assert/strict"
import { submitPaper } from "../src/services/paperFiller.ts"

const paper = {paperId:"abc",homeworkId:1}
const mixed = [{id:1,obj:true,ans:["B"]},{id:"2",obj:false}]
const send = questions => submitPaper(paper, questions, "mock", () => {})
function mock(fail = "", saved = {reportId:"123",questions:[{id:1,myAnswer:["B"]}]}) {
  const calls = []
  globalThis.GM_xmlhttpRequest = req => {
    const name = new URL(req.url).pathname.split("/").pop()
    calls.push({name,body:req.data && JSON.parse(req.data)})
    const verify = new URL(req.url).searchParams.get("reportId")==="123"
    req.onload({status:200,response:{success:name !== fail,data:verify?saved:{reportId:"123"}}})
  }
  return calls
}
test("mixed paper leaves subjective answers untouched",async()=>{
  const calls = mock()
  await send(mixed)
  assert.deepEqual(calls.map(c=>c.name),["report","submitanswer","report","submitpaper"])
  assert.deepEqual(calls[1].body.answers.map(a=>a.answers),[["B"]])
  assert.equal(calls[3].body.reportId,"123")
})
test("blank paper skips answer writes",async()=>{
  for (const questions of [[],[mixed[1]]]) {
    const calls = mock()
    await send(questions)
    assert.deepEqual(calls.map(c=>c.name),["report","submitpaper"])
  }
})
test("failed save prevents submission",async()=>{
  const calls = mock("submitanswer")
  await assert.rejects(send(mixed))
  assert.equal(calls.length,2)
})
test("rejected submission is not retried",async()=>{
  const calls = mock("submitpaper")
  await assert.rejects(send([]))
  assert.equal(calls.length,2)
})
test("success without verified selections never finalizes a paper",async()=>{
  for (const saved of [
    {reportId:"123"},
    {reportId:"456",questions:[{id:1,myAnswer:["B"]}]},
    {reportId:"123",questions:[{id:1,myAnswer:[],rightAnswer:["B"]}]},
    {reportId:"123",questions:[{id:1,myAnswer:["C"]}]},
    {reportId:"123",questions:[{id:2,myAnswer:["B"]}]},
  ]) {
    const calls = mock("",saved)
    await assert.rejects(send(mixed),/未交卷/)
    assert.deepEqual(calls.map(c=>c.name),["report","submitanswer","report"])
  }
})
test("verify nested multi-select answers independently of order",async()=>{
  const calls = mock("",{reportId:123,paper:{questions:[{id:7,childQuestions:[
    {questionId:1,myAnswer:["C","A"]}]}]}})
  await send([{id:1,obj:true,ans:["A","C"]}])
  assert.equal(calls.at(-1).name,"submitpaper")
})
