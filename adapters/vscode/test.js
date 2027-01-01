const assert = require('node:assert/strict')
const test = require('node:test')
const {exercise, validated, source} = require('./model')
test('exercise only recognises the known forms', () => {
  assert.deepEqual(exercise(source).checks,['ok','fix','ok','ok'])
  assert.deepEqual(exercise(source.replace('description.isEmpty','description.trim().isEmpty')).checks,['ok','ok','ok','ok'])
  assert.ok(exercise('').checks.every(c=>c==='unknown'))
})
test('partial evidence and malformed results cannot validate a ticket', () => {
  const result=exercise(source)
  assert.deepEqual(validated(result,4,true).checks,['unknown','fix','unknown','unknown'])
  assert.throws(()=>validated(result,3,false))
  assert.throws(()=>validated({...result,findings:[]},4,false))
})
