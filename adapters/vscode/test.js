const assert = require('node:assert/strict')
const test = require('node:test')
const {fileScope, files, validated} = require('./model')
const data = fileScope('src/lib.rs','pub fn count() {}')
const finding = {blocking:true,file:'src/lib.rs',line:1,title:'Signature',detail:'Return value',hint:'Check type',test:'Add a test'}
const result = {summary:'Check count()',checks:[],findings:[finding]}

test('standalone review preserves the real path and line without inventing criteria',()=>{
  assert.deepEqual(validated(result,0,data),{...result,files:['src/lib.rs']})
  assert.deepEqual(files({patches:{'staged:lib:a.rs':'','unstaged:lib:a.rs':''}}),['lib:a.rs'])
  assert.notEqual(fileScope('src/lib.rs','changed').snapshot,data.snapshot)
})
test('unrelated references and invalid line numbers are rejected',()=>{
  for (const fields of [{file:'other.dart'},{file:'../key'},{line:-1},{line:'2'}])
    assert.throws(()=>validated({...result,findings:[{...finding,...fields}]},0,data))
})
test('partial evidence and malformed results cannot validate a ticket',()=>{
  const ticket = {...result,checks:['ok','fix','ok','ok']}
  assert.deepEqual(validated(ticket,4,{...data,partial:true}).checks,['unknown','fix','unknown','unknown'])
  assert.throws(()=>validated(ticket,3,data))
  assert.throws(()=>validated({...ticket,findings:[]},4,data))
})
test('rejects generated, sensitive, empty or oversized file previews',()=>{
  for (const path of ['.env.rs','src/secret.js','target/debug/bin.rs','../example.rs','vendor/a.ts'])
    assert.throws(()=>fileScope(path,'text'))
  for (const text of ['','x'.repeat(24001),'password = "example"','x\0y'])
    assert.throws(()=>fileScope('src/lib.rs',text))
})
const {canFinish,sessionStore}=require('./sessions')
const {excerpts}=require('./history')
const {planPrompt,chatPrompt}=require('./mentor')
const {request}=require('./review')
const t1={id:'A',title:'Title',task:'Learn',criteria:['test case'],dependsOn:[],status:'in_progress'}
const t2={...t1,id:'B'}
const plan={project:{name:'App'},tickets:[t1,t2],active:'A'}
test('switching and changing tickets preserves separate review histories',async()=>{
  const memory=new Map()
  const sessions=sessionStore({get:k=>memory.get(k),update:(k,v)=>memory.set(k,v)})
  const first=sessions.open(plan)
  first.reviews.push(result)
  await sessions.save(first,true)
  assert.equal(sessions.open({...plan,active:'B'}).reviews.length,0)
  assert.equal(sessions.open(plan).reviews.length,1)
  assert.equal(sessions.open({...plan,tickets:[{...t1,task:'New'}]}).reviews.length,0)
  assert.equal(memory.size,1)
})
test('finish requires a complete review and tolerates only suggestions',()=>{
  const ok={checks:['ok'],findings:[{blocking:false}],partial:false}
  assert(canFinish(t1,ok))
  for(const bad of [{partial:true},{checks:[]},{checks:['unknown']},{findings:[{blocking:true}]}])
    assert.equal(canFinish(t1,{...ok,...bad}),false)
})
test('mentor and review context follows the ticket and import drops fenced code',()=>{
  assert.equal(excerpts(['Ticket\n```rs\nfn main() {}\n```\npassword = 23']).trim(),'Ticket\n[extrait retiré]')
  assert.match(chatPrompt(plan,{ticket:t1,reviews:[]},[],'help'),/test case/)
  assert.match(planPrompt(plan,{goal:'next step'}),/next step/)
  assert.match(request(t1,[],data),/test case/)
})
test('a fresh window resumes opt-in reviews by ticket content, not status or agent',async()=>{
  const storage=new Map()
  const store={get:k=>storage.get(k),update:(k,v)=>storage.set(k,v)}
  const one=sessionStore(store)
  const original=one.open(plan)
  original.checks[0]=true
  original.reviews.push({...result,agent:'Codex'})
  await one.save(original,true)
  const two=sessionStore(store)
  const restored=two.open({...plan,tickets:[{...t1,status:'paused'}]})
  assert.equal(restored.reviews[0].agent,'Codex')
  assert.equal(restored.checks[0],true)
  await two.save(restored,false)
  assert.equal(sessionStore(store).open(plan).reviews.length,0)
})
