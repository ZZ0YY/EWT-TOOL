import test from 'node:test'
import assert from 'node:assert/strict'
import { limitConcurrency } from '../src/services/concurrency.ts'

test('bounded scans release slots even after failures',async()=>{
  let active=0, peak=0
  const run=limitConcurrency(5)
  const results=await Promise.allSettled(Array.from({length:20},(_,i)=>run(async()=>{
    peak=Math.max(peak,++active)
    await new Promise(resolve=>setTimeout(resolve,5))
    active--
    if(i===2) throw Error('mock')
    return i
  })))
  assert.equal(peak,5)
  assert.equal(results[2].status,'rejected')
  assert.equal(results[19].value,19)
})
