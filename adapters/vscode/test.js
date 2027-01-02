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

const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
function sample(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'dalil école '))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  return root
}

test('discovery ignores relative entries, directories and workspace executables',t=>{
  const {candidates}=require('./executables')
  const root=sample(t)
  const name=path.parse(process.execPath).name
  const dir=path.dirname(process.execPath)
  assert.deepEqual(candidates(name,root,['.',dir]),[process.execPath])
  assert.deepEqual(candidates(name,dir,[dir]),[])
  fs.mkdirSync(path.join(root,path.basename(process.execPath)))
  assert.deepEqual(candidates(name,undefined,[root]),[])
  assert.equal(excerpts(['Exemple C:\\Users\\Example\\repo\\main.js']),'Exemple [chemin]')
})

test('native helper distinguishes an empty project from unsupported planning and corrupt data',async t=>{
  const root=sample(t)
  const {board}=require('./runtime')
  const initial=await board(root)
  if(process.platform==='win32') {
    assert.equal(initial.revision,'unsupported')
    await assert.rejects(board(root,'propose',{}),/Planification/)
    assert(!fs.existsSync(path.join(root,'.dalil')))
  } else {
    assert.equal(initial.revision,'empty')
    fs.mkdirSync(path.join(root,'.dalil'))
    fs.writeFileSync(path.join(root,'.dalil','project.json'),'{')
    await assert.rejects(board(root),/impossible/)
  }
})

test('standalone controller previews, cancels and rechecks a saved file without planning writes',async t=>{
  const root=sample(t)
  const folder={uri:{scheme:'file',fsPath:root},name:'Sample'}
  const file=path.join(root,'src','école.js')
  fs.mkdirSync(path.dirname(file))
  fs.writeFileSync(file,'const n=1')
  const doc={uri:{scheme:'file',fsPath:file},getText:()=>fs.readFileSync(file,'utf8')}
  const noop=()=>{}
  const mock={
    ExtensionMode:{Test:2,Development:1},env:{},commands:{registerCommand:noop},
    window:{activeTextEditor:{document:doc},onDidChangeActiveTextEditor:noop,registerWebviewViewProvider:noop},
    workspace:{workspaceFolders:[folder],getWorkspaceFolder:()=>folder,asRelativePath:()=>path.relative(root,file),
      createFileSystemWatcher:()=>({onDidChange:noop,onDidCreate:noop,onDidDelete:noop}),
      onDidChangeTextDocument:noop,onDidChangeWorkspaceFolders:noop}
  }
  const store={get:k=>k==='agent'?manual.name:undefined}
  const actions=[]
  const api=require('./extension').activate({extensionMode:2,workspaceState:store,subscriptions:[]},mock,
    async (repo,action='show')=>{
      actions.push(action)
      return {revision:'unsupported',standalone:'Indisponible',tickets:[]}
    })
  t.after(()=>require('./runtime').setWorkspaceRoot(()=>undefined))
  const {receive,inspect}=api
  await receive({action:'ready'})
  for(const action of ['manual','plan','accept','finish','import']) await receive({action})
  assert.match(inspect().error,/indisponibles/)
  let copied
  api.setClipboard({writeText:async text=>{copied=text}})
  const tick=()=>new Promise(resolve=>setImmediate(resolve))
  for(const mode of ['cancel','correct','stale']) {
    const pending=api.prepare('file')
    await tick()
    assert.deepEqual(inspect().preview.files,['src/école.js'])
    if(mode==='cancel') {
      await receive({action:'cancel'})
      await pending
      assert.equal(copied,undefined)
      continue
    }
    await receive({action:'send'})
    await tick()
    const id=inspect().handoff
    assert(copied.includes(id))
    const reply=checks=>receive({action:'reply',id,text:JSON.stringify({requestId:id,checks,summary:'OK',findings:[]})})
    if(mode==='correct') {
      await reply(['OK'])
      await tick()
      assert.match(inspect().error,/checks\[0\]/)
      assert.equal(inspect().handoff,id)
    } else fs.writeFileSync(file,'const n=2')
    await reply([])
    await pending
    if(mode==='stale') assert.match(inspect().error,/changé/)
    assert.equal(inspect().state.reviews.length,1)
  }
  assert(actions.every(action=>action==='show'))
  assert(!fs.existsSync(path.join(root,'.dalil')))
})

test('without a trusted Python, a fresh folder works but an existing backlog cannot be ignored',async t=>{
  const root=sample(t)
  const runtime=require('./runtime')
  // Exclude the whole filesystem containing Python from trusted candidates.
  runtime.setWorkspaceRoot(()=>path.parse(process.execPath).root)
  t.after(()=>runtime.setWorkspaceRoot(()=>undefined))
  if(require('./executables').interpreters(path.parse(process.execPath).root).length)
    return t.skip('An interpreter is on another volume')
  const board=await runtime.board(root)
  assert.equal(board.revision,'no-python')
  assert.match(board.standalone,/Python/)
  assert(!fs.existsSync(path.join(root,'.dalil')))
  fs.mkdirSync(path.join(root,'.dalil'))
  await assert.rejects(runtime.board(root),/parcours existant/)
})

test('language is profile-wide, survives activation and rejects unsupported values',async t=>{
  const noop=()=>{}
  const mock={
    ExtensionMode:{Test:2,Development:1},env:{},commands:{registerCommand:noop},
    window:{onDidChangeActiveTextEditor:noop,registerWebviewViewProvider:noop},
    workspace:{createFileSystemWatcher:()=>({onDidChange:noop,onDidCreate:noop,onDidDelete:noop}),
      onDidChangeTextDocument:noop,onDidChangeWorkspaceFolders:noop}
  }
  const memory=new Map([['language','unknown']])
  const globalState={get:k=>memory.get(k),update:(k,v)=>memory.set(k,v)}
  const activate=()=>require('./extension').activate({
    extensionMode:2,workspaceState:{get:(_,fallback)=>fallback},globalState,subscriptions:[]
  },mock)
  t.after(()=>require('./runtime').setWorkspaceRoot(()=>undefined))
  const api=activate()
  assert.equal(api.inspect().language,'fr')
  for(const id of ['ar','en','fr']){
    await api.receive({action:'language',id})
    assert.equal(api.inspect().language,id)
    await api.receive({action:'language',id:'__proto__'})
    assert.equal(activate().inspect().language,id)
  }
})

test('mentor and copy-paste requests use the selected language across workflows',()=>{
  for(const [lang,marker] of [['fr','en français'],['en','in English'],['ar','بالعربية الفصحى']]){
    for(const [kind,prompt] of [
      ['plan',planPrompt(plan,{},false,lang)],['plan',planPrompt(plan,{},true,lang)],
      ['chat',chatPrompt(plan,{ticket:t1,reviews:[]},[],'help',lang)],
      ['review',request(t1,[],data,lang)]
    ]){
      assert.ok(prompt.includes(marker))
      const copy=manual.request(kind,prompt,lang)
      assert.ok(copy.prompt.includes(marker))
      if(lang!=='fr') assert.doesNotMatch(copy.prompt,/en français/)
    }
  }
  const task=manual.request('review','code','ar')
  assert.throws(()=>manual.response(task,JSON.stringify({requestId:task.id}),'ar'),/حقل إلزامي/)
})

test('sidebar renders language options, localized mentor labels and RTL without changing IDs',()=>{
  const vm=require('node:vm')
  const app={querySelector:()=>null,querySelectorAll:()=>[]}
  const document={documentElement:{},querySelector:()=>app}
  let dispatch
  const context=vm.createContext({document,window:{addEventListener:(_,fn)=>{dispatch=fn}},
    acquireVsCodeApi:()=>({postMessage:()=>{}})})
  for(const file of ['i18n.js','sidebar.js']){
    assert.ok(require('./package.json').files.includes(file))
    vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context)
  }
  const state={project:'Demo',agent:manual.name,board:{tickets:[]},reviews:[],chat:[],
    chooser:{welcome:true,options:[{label:manual.name,description:'Toute application ou tout agent IA'}]}}
  for(const [language,label] of [['fr','Bienvenue sur Dalil'],['ar','مرحبًا بك في دليل'],['en','Welcome to Dalil']]){
    dispatch({data:{...state,language}})
    assert.equal(document.documentElement.dir,language==='ar'?'rtl':'ltr')
    assert.equal(document.documentElement.lang,language)
    assert.ok(app.innerHTML.includes(label))
    assert.match(app.innerHTML,/value="Copier-coller" checked/)
    assert.equal(app.innerHTML.match(/<option /g).length,3)
    dispatch({data:{...state,chooser:null,language}})
    assert.match(app.innerHTML,/id="menu".*id="language"/s)
  }
})

test('model preferences are isolated and only visible, safe cached IDs are suggested',async t=>{
  const models=require('./models')
  const home=sample(t)
  const prefs=new Map([['hermesModel','provider/model:small'],['codexModel','--bad']])
  assert.equal(models.selected(prefs,'Hermes'),'provider/model:small')
  assert.equal(models.selected(prefs,'Codex'),'')
  assert.equal(models.selected(prefs,manual.name),'')
  assert.throws(()=>models.flags('--bad'))
  assert.deepEqual(await models.suggestions('Codex',home),[])
  fs.writeFileSync(path.join(home,'models_cache.json'),JSON.stringify({models:[
    {visibility:'list',slug:'small'},{visibility:'hide',slug:'hidden'},{visibility:'list',slug:'--bad'}
  ]}))
  assert.deepEqual(await models.suggestions('Codex',home),['small'])
  const custom={showQuickPick:async rows=>rows.at(-1),showInputBox:async()=>'provider/mini'}
  assert.equal(await models.pick(custom,'Hermes','',false,s=>s),'provider/mini')
  assert.equal(await models.pick({showQuickPick:async()=>undefined},'Hermes','large',true,s=>s),undefined)
})

test('all three clients receive an explicit model only when selected',async t=>{
  const runtime=require('./runtime')
  const file=require.resolve('./mentor')
  const original=require.cache[file]
  t.after(()=>{require.cache[file]=original})
  let args
  t.mock.method(runtime,'run',async(name,argv)=>{
    args=argv
    const reply={answer:'OK'}
    return JSON.stringify(name==='claude'?{structured_output:reply}:reply)
  })
  delete require.cache[file]
  const {ask}=require('./mentor')
  for(const agent of ['Codex','Claude Code','Hermes']){
    await ask(agent,'chat','hello',undefined,'small')
    assert.deepEqual(args.slice(args.indexOf('--model'),args.indexOf('--model')+2),['--model','small'])
    await ask(agent,'chat','hello',undefined,'')
    assert.ok(!args.includes('--model'))
  }
})

test('a preview override applies only to that review and is retained in history',async t=>{
  const root=sample(t)
  const folder={uri:{scheme:'file',fsPath:root},name:'Sample'}
  const file=path.join(root,'example.js')
  fs.writeFileSync(file,'const n=1')
  const doc={uri:{scheme:'file',fsPath:file},getText:()=>fs.readFileSync(file,'utf8')}
  const noop=()=>{}
  const memory=new Map([['agent','Codex']])
  const store={get:(k,d)=>memory.get(k)??d,update:(k,v)=>memory.set(k,v)}
  const mock={
    ExtensionMode:{Test:2,Development:1},env:{},commands:{registerCommand:noop},
    window:{activeTextEditor:{document:doc},onDidChangeActiveTextEditor:noop,registerWebviewViewProvider:noop,
      showQuickPick:async options=>options.at(-1),showInputBox:async()=>choice},
    workspace:{workspaceFolders:[folder],getWorkspaceFolder:()=>folder,asRelativePath:()=>path.basename(file),
      createFileSystemWatcher:()=>({onDidChange:noop,onDidCreate:noop,onDidDelete:noop}),
      onDidChangeTextDocument:noop,onDidChangeWorkspaceFolders:noop}
  }
  let choice='large'
  const sent=[]
  t.mock.method(require('./mentor'),'ask',async(agent,kind,prompt,signal,model)=>{
    sent.push([kind,model])
    return kind==='chat'?{answer:'OK'}:{summary:'OK',checks:[],findings:[]}
  })
  t.mock.method(require('./models'),'pick',async()=>choice)
  const api=require('./extension').activate({extensionMode:2,workspaceState:store,subscriptions:[]},mock,
    async()=>({revision:'1',tickets:[],blocked:{}}))
  t.after(()=>require('./runtime').setWorkspaceRoot(()=>undefined))
  await api.receive({action:'ready'})
  await api.receive({action:'model'})
  assert.equal(memory.get('codexModel'),'large')
  const pending=api.prepare('file')
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(api.inspect().preview)
  choice='small'
  await api.receive({action:'model'})
  assert.equal(api.inspect().model,'small')
  assert.deepEqual(sent,[])
  await api.receive({action:'send'})
  await pending
  assert.equal(api.inspect().state.reviews[0].model,'small')
  assert.equal(api.inspect().model,'large')
  await api.receive({action:'chat',text:'Hi'})
  assert.deepEqual(sent,[['review','small'],['chat','large']])
  choice=''
  await api.receive({action:'model'})
  assert.equal(api.inspect().model,'')
})
