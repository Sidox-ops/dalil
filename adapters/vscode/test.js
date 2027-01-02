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

const manual=require('./manual')
test('Copy-paste reviews bind the response to a single request and verify its scope',()=>{
  const first=manual.request('review','my scope')
  const other=manual.request('review','my scope')
  assert.notEqual(first.id,other.id)
  assert(first.prompt.includes(first.id))
  const raw=JSON.stringify({...result,requestId:first.id})
  assert.deepEqual(validated(manual.response(first,'Voici la revue\n```json\n'+raw+'\n```'),0,data).files,['src/lib.rs'])
  assert.throws(()=>manual.response(other,raw),/identifiant/)
  assert.throws(()=>manual.response(first,JSON.stringify(result)),/identifiant/)
  assert.throws(()=>manual.response(first,'broken'),/JSON/)
  assert.throws(()=>validated(manual.response(first,raw),1,data))
})
test('Copy-paste plans require tickets, chat accepts plain text and rejects the copied prompt',()=>{
  const task=manual.request('plan','Read')
  assert.throws(()=>manual.response(task,JSON.stringify({requestId:task.id,tickets:[]})),/project.*manquant/)
  const chat=manual.request('chat','Question')
  assert.deepEqual(manual.response(chat,' Un indice '),{answer:'Un indice'})
  for(const text of [chat.prompt,'  ',null,'a'.repeat(12001)]) assert.throws(()=>manual.response(chat,text))
})

test('manual plans enforce request identity and nested schema before backlog validation',()=>{
  const task=manual.request('plan','Read')
  const project={name:'Example',description:'Practice',stack:['Rust'],learningGoals:[]}
  const {status,...ticket}=t1
  const payload={project,tickets:[ticket]}
  const parse=fields=>manual.response(task,JSON.stringify({requestId:task.id,...payload,...fields}))
  assert.deepEqual(parse({}),payload)
  assert.throws(()=>parse({requestId:manual.request('plan','Read').id}),/identifiant/)
  for(const fields of [{project:{...project,stack:'Rust'}},{tickets:[{...ticket,criteria:[1]}]},
    {tickets:[t1]},{tickets:[null]},{revision:'other'}]) assert.throws(()=>parse(fields),/JSON/)
})
test('manual reviews reject malformed findings, unexpected fields and unknown checks',()=>{
  const task=manual.request('review','code')
  for(const fields of [{checks:['yes']},{summary:null},{extra:true},{findings:[null]},
    {findings:[{...finding,blocking:'false'}]},{findings:[{...finding,line:1.5}]}])
    assert.throws(()=>manual.response(task,JSON.stringify({...result,requestId:task.id,...fields})),/JSON/)
})

test('pasted replies identify only trusted fields and can be fixed in place',()=>{
  const review=manual.request('review','code')
  const plan=manual.request('plan','goal')
  const parse=(task,fields)=>manual.response(task,JSON.stringify({requestId:task.id,...fields}))
  const good={...result,checks:['ok']}
  assert.throws(()=>parse(review,{...good,checks:['OK']}),/checks\[0\].*ok, fix, unknown/)
  assert.throws(()=>parse(review,{...good,findings:[{...finding,line:undefined}]}),/findings\[0\].line.*manquant/)
  assert.deepEqual(parse(review,good),good)
  const {status,...ticket}=t1
  const project={name:'App',description:'Goal',stack:[],learningGoals:[]}
  const submit=t=>parse(plan,{project,tickets:[ticket,t]})
  assert.throws(()=>submit({...ticket,criteria:['a',42]}),/tickets\[1\].criteria\[1\].*texte/)
  assert.throws(()=>submit({...ticket,privateKey:'privateValue'}),err=>{
    assert.match(err.message,/tickets\[1\].*inattendu/)
    assert.doesNotMatch(err.message,/private/)
    return true
  })
  assert.equal(submit({...ticket,id:'B'}).tickets.length,2)
})
