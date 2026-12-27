import test from "node:test"
import assert from "node:assert/strict"
import { record,clearLog,watchLog,reportLines } from "../src/services/log.ts"

test("diagnostics only copy known fields, bound storage, reload and clear",()=>{
  let saved = "[]"
  globalThis.__VERSION__ = "2.3.0"
  globalThis.GM_getValue = () => saved
  globalThis.GM_setValue = (_,value) => { saved = value }
  watchLog(()=>{})
  for(let i=0;i<53;i++) record("扫描作业",new Error("token=SECRET 账号=123456789"))
  record("查询缓存",new Error("限流 HTTP 429 https://example.invalid/SECRET"))
  assert.doesNotMatch(saved,/SECRET|123456789|example/)
  assert.equal(reportLines().length,50)
  assert.match(reportLines()[0],/查询缓存 · 限流 · HTTP 429/)
  saved = JSON.stringify([...JSON.parse(saved),{stage:"SECRET"}])
  watchLog(()=>{})
  assert.equal(reportLines().length,50)
  clearLog()
  assert.equal(saved,"[]")
  assert.deepEqual(reportLines(),[])
})
