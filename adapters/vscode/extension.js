const models = require('./models')
const fs = require('node:fs')
const path = require('node:path')
const {randomBytes} = require('node:crypto')
const {fileScope, files, validated} = require('./model')
const api = require('./review')
const runtime = require('./runtime')
const {inside} = require('./executables')
const {sessionStore,canFinish,key} = require('./sessions')
const mentor = require('./mentor')
const manual = require('./manual')
const {translate,supported} = require('./i18n')
const history = require('./history')

function activate(ctx, vscode=require('vscode'), backlog=runtime.board) {
  const {window, workspace, commands, Uri} = vscode
  const {subscriptions, workspaceState:store} = ctx
  const savedLanguage=ctx.globalState?.get('language')
  let language=supported(savedLanguage)?savedLanguage:'fr'
  const tr=(key,...args)=>translate(language,key,...args)
  const sessions = sessionStore(store)
  let clipboard = vscode.env.clipboard
  let view, job, preview, status = '', error = '', proposal, lastRead, loading, tab
  let saveLocally = store.get('saveLocally',false)
  let agent = store.get('agent',manual.name)
  if(agent==='Claude Desktop') agent=manual.name // Previous workspace setting
  if(agent==='Claude') agent='Claude Code'
  let chooser, handoff
  const manualMode=()=>agent===manual.name
  const projectModel=()=>models.selected(store,agent)
  async function pickModel() {
    if(manualMode() || !board || (job && !preview)) return
    const client=agent, request=preview
    const id=await models.pick(window,client,request?job.model:projectModel(),!!request,tr)
    if(id===undefined || agent!==client || preview!==request || job?.signal.aborted) return
    if(request) job.model=id
    else if(!job) await store.update(models.keys[client],id || undefined)
    draw()
  }
  let board, archived, changedSinceReview=false
  let state = {ticket:null,checks:[],reviews:[]}
  const root = () => workspace.workspaceFolders?.length === 1 &&
    workspace.workspaceFolders[0].uri.scheme === 'file' ? workspace.workspaceFolders[0] : undefined
  runtime.setWorkspaceRoot(()=>root()?.uri.fsPath)
  const relative=uri=>workspace.asRelativePath(uri,false).split(path.sep).join('/')
  let editor = window.activeTextEditor
  function activeFile() {
    const doc = editor?.document
    if (!root() || !doc || doc.isClosed || doc.uri.scheme !== 'file' ||
        workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath !== root().uri.fsPath) return
    return relative(doc.uri)
  }
  const conversations = new Map()
  function threads() {
    const id=agent+':'+key(state.ticket)
    if(!conversations.has(id)) conversations.set(id,{current:0,rows:[[]]})
    return conversations.get(id)
  }
  const chat=()=>threads().rows[threads().current]
  const recentChat=()=>chat().slice(-8).map(({role,text})=>({role,text}))
  function switchChat(action,index) {
    const data=threads()
    if(action==='newChat' && chat().length) {
      data.rows.unshift([])
      data.current=0
      if(data.rows.length>20) data.rows.pop()
    }
    if(action==='clear') {
      data.rows.splice(data.current,1)
      if(!data.rows.length) data.rows.push([])
      data.current=0
    }
    if(action==='thread' && Number.isInteger(index) && data.rows[index]) data.current=index
    tab='chat'
    draw()
  }
  function draw() {
    if (!view) return
    const navigation=tab
    tab=undefined
    return view.webview.postMessage({...state,language,busy:!!job,status:tr(status),error:tr(error),preview,proposal,changedSinceReview,finish:!!lastRead && canFinish(state.ticket,state.reviews[0]),board,agent,model:job?.model ?? projectModel(),chat:chat(),current:threads().current,threads:threads().rows.map(r=>r[0]?.text.slice(0,55) || tr('Nouveau fil')),
      tab:navigation,archived,saveLocally,legacy:!!store.get('personal') && !board?.project,
      chooser,manualMode:manualMode(),
      handoff:handoff && {id:handoff.id,kind:handoff.kind,label:handoff.label},
      project:root()?.name,active:activeFile()})
  }
  function planningAvailable() {
    if(!board?.standalone) return !!board
    error=tr(board.standalone)+' '+tr('Création, import et suivi des tickets indisponibles. Ouvre un fichier enregistré pour une revue.')
    draw()
    return false
  }
  function apply(next) {
    const changed = next?.revision !== board?.revision
    if (changed) {
      archived=undefined
      board=next
      state=next ? sessions.open(next) : {ticket:null,checks:[],reviews:[]}
      lastRead=undefined
      changedSinceReview=false
      proposal=undefined
      tab=state.ticket?'ticket':'project'
    }
  }
  async function refresh() {
    if (job) return
    const repo=root()?.uri.fsPath
    const token=loading={}
    try {
      const current=repo ? await backlog(repo) : undefined
      if (token!==loading || job) return
      apply(current)
      error=''
    } catch (e) {
      if(token!==loading) return
      apply(undefined)
      error=e.message
    }
    draw()
  }
  async function save() {
    await sessions.save(state,saveLocally)
    draw()
  }
  async function busy(label,task) {
    if(job || !root() || !board) return
    chooser=undefined
    loading=null
    const controller=job=new AbortController()
    controller.model=projectModel()
    const repo=root().uri.fsPath
    status=label
    error=''
    draw()
    try {
      const current=await backlog(repo)
      if(controller.signal.aborted) return
      if(current.revision!==board.revision) {
        apply(current)
        throw Error('Le parcours a changé. Vérifie le ticket avant de continuer.')
      }
      if(!controller.signal.aborted) await task(repo,controller.signal)
    } catch(e) {
      if (!controller.signal.aborted) error=e.message
    } finally {
      preview=undefined
      handoff=undefined
      status=''
      job=undefined
      draw()
      if (root()?.uri.fsPath!==repo) await refresh()
    }
  }
  async function confirm(data) {
    if(job.signal.aborted) return false
    preview=data
    status=''
    const ok=await new Promise(resolve=>{
      job.confirm=resolve
      job.signal.addEventListener('abort',()=>resolve(false),{once:true})
      draw()
    })
    preview=undefined
    status=manualMode()?'Préparation de la copie…':tr('Réponse de')+' '+agent+'…'
    draw()
    return ok && !job.signal.aborted
  }
  async function exchange(kind,data,signal,validate,verify) {
    const request=manualMode()?manual.request(kind,data.prompt,language):null
    if(request || kind!=='chat') {
      if(!await confirm({...data,prompt:request?.prompt ?? data.prompt})) return
    }
    if(verify) await verify()
    if(signal.aborted) return
    if(!request) {
      const output=await mentor.ask(agent,kind,data.prompt,signal,job.model)
      if(verify) await verify()
      if(!signal.aborted) return validate(output)
      return
    }
    await clipboard.writeText(request.prompt)
    while(!signal.aborted) {
      const text=await new Promise(resolve=>{
        const cancel=()=>resolve()
        handoff={...request,label:data.label,resolve(value){
          signal.removeEventListener('abort',cancel)
          resolve(value)
        }}
        signal.addEventListener('abort',cancel,{once:true})
        draw()
      })
      handoff=undefined
      if(signal.aborted) return
      error=''
      if(verify) await verify()
      if(signal.aborted) return
      try { return await validate(manual.response(request,text,language)) }
      catch(e) { error=e.message }
    }
  }
  async function checkBoard(repo) {
    const current=await backlog(repo)
    if(current.revision!==board.revision) {
      apply(current)
      throw Error('Le ticket ou le parcours a changé. Recommence avec la version actuelle.')
    }
  }
  async function change(action,id) {
    return busy('Mise à jour…',async repo=>{
      const payload={id,revision:board.revision}
      if(action==='start' && board.blocked[id]?.length) throw Error('Termine les tickets prérequis.')
      if(action==='start' && board.active && board.active!==id) {
        const approve=await window.showInformationMessage(tr('Mettre {0} en pause et démarrer {1} ?',board.active,id), {modal:true}, tr('Changer de ticket'))
        if(!approve) return
        payload.pause=board.active
      }
      if(action==='finish') {
        const r=state.reviews[0]
        if(id!==board.active || !canFinish(state.ticket,r) || !lastRead)
          throw Error('Une nouvelle revue complète est nécessaire pour terminer ce ticket.')
        await lastRead()
        Object.assign(payload,{checks:r.checks,partial:r.partial,blocking:false})
      }
      const next=await backlog(repo,action,payload)
      apply(next)
      if(action==='finish') tab='project'
    })
  }
  async function validatedPlan(repo,plan) {
    const data={...plan,revision:board.revision}
    const next=await backlog(repo,'validate',data)
    return {project:next.project,tickets:data.tickets,revision:data.revision,blocked:next.blocked}
  }
  async function propose(repo,plan) {
    proposal=await validatedPlan(repo,plan)
    tab='project'
  }
  function accept(start) {
    return busy('Enregistrement…',async repo=>{
      if(!proposal) return
      const {project,tickets,revision}=proposal
      apply(await backlog(repo,'propose',{project,tickets,revision,start}))
    })
  }
  async function define() {
    await focus()
    if(!board) await refresh()
    if(!job && planningAvailable()){ chooser=undefined; tab='manual'; draw() }
  }
  function dirty(repo) {
    return workspace.textDocuments.some(doc=>doc.isDirty && workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath===repo)
  }
  function localPath(repo, name) {
    const absolute = path.resolve(repo, name)
    const real = fs.realpathSync(absolute)
    const canonical=path.relative(repo,absolute).split(path.sep).join('/')
    if (!inside(fs.realpathSync(repo),real) || canonical!==name)
      throw Error('Le fichier doit appartenir au dossier ouvert.')
    return absolute
  }
  async function jump(number, index) {
    const finding = (archived || state).reviews.find(r=>r.number===number)?.findings[index]
    if (!finding?.file || !root()) return
    const uri = Uri.file(localPath(root().uri.fsPath, finding.file))
    const doc = await workspace.openTextDocument(uri)
    const line = finding.line > 0 && finding.line <= doc.lineCount ? doc.lineAt(finding.line-1).range : undefined
    await window.showTextDocument(doc,{selection:line})
  }
  async function prepare(kind) {
    if(job || proposal || archived) return
    const file=activeFile()
    const doc=editor?.document
    return busy('Choix du périmètre…',async (repo,signal)=>{
      if(board.revision==='no-python' && !file)
        throw Error('Ouvre et enregistre un fichier source dans ce dossier pour le faire relire.')
      const choices=[
        ...(file ? [{label:tr('Fichier ouvert'),description:file,kind:'file'}] : []),
        {label:tr('Changements en cours'),description:tr('Modifications enregistrées'),kind:'wip'},
        {label:tr('Dernier commit'),description:tr('HEAD comparé à son parent'),kind:'commit'}
      ]
      if(board.revision==='no-python') choices.splice(1)
      const pick=kind ? choices.find(c=>c.kind===kind) :
        choices.length===1 ? choices[0] : await window.showQuickPick(choices,{title:tr('Que faut-il examiner ?')},signalToken(signal))
      if(!pick || signal.aborted) return
      const read=async()=>{
        if(repo!==root()?.uri.fsPath) throw Error('Le projet a changé.')
        if(pick.kind==='file'){
          if(doc.isClosed || doc.isDirty || doc.uri.fsPath!==localPath(repo,file))
            throw Error('Rouvre et enregistre le fichier avant de lancer la revue.')
          return fileScope(file,doc.getText())
        }
        if(pick.kind==='wip' && dirty(repo)) throw Error('Enregistre tes modifications avant de lancer la revue.')
        return api.scope(repo,pick.kind==='commit',signal)
      }
      status='Lecture du code…'
      draw()
      const data=await read()
      if(signal.aborted) return
      const paths=files(data)
      const previous=state.reviews.find(r=>r.files?.some(name=>paths.includes(name)))
      const prompt=api.request(state.ticket,previous?.findings.filter(f=>paths.includes(f.file)),data,language)
      const label=pick.label+(data.head?' · '+data.head.slice(0,7):'')
      const verify=async()=>{
        if((await read()).snapshot!==data.snapshot) throw Error('Le code a changé. Relance la revue sur la nouvelle version.')
        await checkBoard(repo)
      }
      const result=await exchange('review',{label,files:paths,patches:data.patches,prompt,
        excluded:Object.keys(data.skipped||{}).length},signal,
        output=>validated(output,state.ticket?.criteria.length || 0,data),verify)
      if(!result || signal.aborted) return
      lastRead=verify
      changedSinceReview=false
      state.reviews.unshift({...result,label,agent,model:job.model,partial:data.partial,at:Date.now(),number:(state.reviews[0]?.number || 0)+1})
      state.reviews.length=Math.min(20,state.reviews.length)
      await save()
      tab='reviews'
    })
  }
  function signalToken(signal) {
    const source = new vscode.CancellationTokenSource()
    signal.addEventListener('abort',()=>source.cancel(),{once:true})
    return source.token
  }

  async function generate(repo,brief,signal,imported=false) {
    const prompt=mentor.planPrompt(board,brief,imported,language)
    const label=imported?tr('Extraction des tickets'):tr('Proposition de parcours')
    const plan=await exchange('plan',{label,files:[],prompt},signal,
      output=>validatedPlan(repo,{project:output.project,tickets:output.tickets}),()=>checkBoard(repo))
    if(!plan || signal.aborted) return
    await checkBoard(repo)
    proposal=plan
    tab='project'
  }
  function plan(m) {
    return busy('Préparation du cadrage…',async (repo,signal)=>{
      const brief={name:root().name,goal:m.goal?.trim().slice(0,2000),stack:m.stack?.slice(0,200),learning:m.learning?.slice(0,300)}
      if(m.chat) brief.discussion=recentChat()
      if(!brief.goal && !brief.discussion?.length) throw Error('Décris ton objectif pour continuer.')
      await generate(repo,brief,signal)
    })
  }
  function importChat() {
    if(!planningAvailable()) return
    return busy('Recherche des conversations du projet…',async (repo,signal)=>{
      const options=['Codex','Claude','Hermes'].map(label=>({label,description:tr('Historique local')+' · '+root().name}))
      const source=await window.showQuickPick(options,{title:tr('Où as-tu discuté de ce projet ?')},signalToken(signal))
      if(!source || signal.aborted) return
      const rows=await history.read(source.label,repo,null,signal)
      if(!rows.length) throw Error('Aucun historique local compatible pour ce dossier. Colle la consigne dans le cadrage.')
      const items=rows.map((r,i)=>({label:r.name || source.label+' · '+new Date(r.at*1000).toLocaleString(language),
        description:r.name?new Date(r.at*1000).toLocaleString(language):'#'+(i+1),id:r.id}))
      const selected=await window.showQuickPick(items,{title:tr('Choisis le fil à prévisualiser')},signalToken(signal))
      if(!selected || signal.aborted) return
      const replies=await history.read(source.label,repo,selected.id,signal)
      await generate(repo,history.excerpts(replies),signal,true)
    })
  }
  function discuss(text) {
    if(typeof text!=='string' || !text.trim() || text.length>4000) return
    return busy('Ton mentor réfléchit…',async (repo,signal)=>{
      const rows=chat()
      const prompt=mentor.chatPrompt(board,state,recentChat(),text.trim(),language)
      const result=await exchange('chat',{label:tr('Question au mentor'),files:[],prompt},signal,output=>output,()=>checkBoard(repo))
      if(!result || signal.aborted) return
      await checkBoard(repo)
      threads().rows[threads().current]=[...rows,{role:'user',text:text.trim()},{role:'mentor',text:result.answer,model:job.model}].slice(-60)
      tab='chat'
    })
  }
  let ready
  const loaded = new Promise(resolve => { ready = resolve })
  async function choose(welcome=false,onlyIfDisconnected=false) {
    const options=await mentor.choices()
    if(job || !board) return
    if(onlyIfDisconnected && !options.find(o=>o.label===agent)?.notice) return
    chooser={welcome,options}
    error=''
    draw()
  }
  async function receive(m) {
    const {action,index,number,id}=m
    if(action==='editDraft' && proposal && !job) {
      return busy('Validation…',async repo=>{
        if(!Number.isInteger(index) || !proposal.tickets[index]) return
        const tickets=proposal.tickets.map((t,i)=>i===index?{...t,title:m.title,task:m.task,criteria:m.criteria}:t)
        await propose(repo,{project:proposal.project,tickets})
      })
    }
    if(action==='ready') {
      await refresh()
      if(!job && board && !chooser) {
        if(!store.get('agent')) await choose(true)
        else if(agent==='Claude Code') await choose(false,true)
      }
      ready()
      return draw()
    }
    if(action==='model') return pickModel()
    if(action==='cancel') return job?.abort()
    if(action==='send' && preview) return job?.confirm(true)
    if(handoff && id===handoff.id) {
      if(action==='reply') return handoff.resolve(m.text)
      if(action==='copy') return clipboard.writeText(handoff.prompt)
    }
    if(job) return
    if(action==='language' && supported(id)) {
      await ctx.globalState.update('language',id)
      language=id
      return draw()
    }
    if(action==='refresh') return refresh()
    if(action==='open') return commands.executeCommand('vscode.openFolder')
    if(!board) return
    if(['editDraft','archive','accept','plan','import','manual','legacy','start','pause','finish','reopen','persist'].includes(action) && !planningAvailable()) return
    if(action==='archive') {
      if(!board.tickets.some(t=>t.id===id)) return
      archived=sessions.open({...board,active:id})
      return draw()
    }
    if(action==='back'){archived=undefined;tab='project';return draw()}
    if(action==='review') return prepare()
    if(action==='jump') return jump(number,index)
    if(action==='persist') {
      if(saveLocally && !await window.showInformationMessage(tr('Désactiver la conservation et supprimer les revues enregistrées du projet ?'), {modal:true}, tr('Désactiver'))) return
      if(saveLocally) for(const name of store.keys().filter(k=>k.startsWith('ticket.'))) await store.update(name,undefined)
      saveLocally=!saveLocally
      await store.update('saveLocally',saveLocally)
      return save()
    }
    if(action==='agent') return choose(chooser?.welcome)
    if(action==='dismiss'){chooser=undefined;return draw()}
    if(action==='selectAgent' && chooser) {
      const selected=chooser.options.find(o=>o.label===id)
      if(selected && !selected.notice) {
        chooser=undefined
        agent=selected.label
        await store.update('agent',agent)
        error=selected.notice || ''
        draw()
        if(agent==='Hermes' && !projectModel() && !error) await receive({action:'model'})
      }
      return
    }
    if(action==='discard') {proposal=undefined; error=''; tab='project';return draw()}
    if(action==='accept') return accept(id)
    if(action==='plan') return plan(m)
    if(action==='import') return importChat()
    if(action==='chat') return discuss(m.text)
    if(['clear','thread','newChat'].includes(action)) return switchChat(action,index)
    if(action==='manual' || action==='legacy') return busy('Vérification…',async repo=>{
      const old=store.get('personal')?.ticket
      const ticket=action==='legacy' && old?
        {id:'TASK-001',title:old.title,task:old.task,criteria:old.criteria,dependsOn:[]} : m.ticket
      await propose(repo,{project:{name:root().name,description:m.description || ticket.title,stack:[],learningGoals:[]},tickets:[ticket]})
    })
    if(['start','pause','finish','reopen'].includes(action)) return change(action,id)
    if(state.ticket && action==='toggle' && Number.isInteger(index) && index>=0 && index<state.ticket.criteria.length) {
      state.checks[index]=!state.checks[index]
      await save()
    }
  }
  const focus=()=>commands.executeCommand('dalil.mentor.focus')
  const watcher=workspace.createFileSystemWatcher('**/.dalil/{project,backlog}.json')
  let debounce
  function changed() {
    clearTimeout(debounce)
    debounce=setTimeout(()=>{if(!job && view) refresh()},250)
  }
  subscriptions.push(
    watcher,watcher.onDidChange(changed),watcher.onDidCreate(changed),watcher.onDidDelete(changed),
    {dispose:()=>clearTimeout(debounce)},
    workspace.onDidChangeTextDocument(event=>{
      if(!event.contentChanges.length || event.document.uri.scheme!=='file' || !state.reviews.length) return
      const file=relative(event.document.uri)
      if(!changedSinceReview && state.reviews[0].files?.includes(file)) {
        changedSinceReview=true
        lastRead=undefined
        draw()
      }
    }),
    window.onDidChangeActiveTextEditor(e=>{ if(e){editor=e;if(!job)draw()} }),
    workspace.onDidChangeWorkspaceFolders(()=>{job?.abort();changed()}),
    commands.registerCommand('dalil.open',focus),
    commands.registerCommand('dalil.review',async()=>{await focus();if(!board) await refresh();return prepare()}),
    commands.registerCommand('dalil.ticket',define),
    commands.registerCommand('dalil.chat',async()=>{await focus();if(!board) await refresh();chooser=undefined;tab='chat';draw()}),
    commands.registerCommand('dalil.import',async()=>{await focus();if(!board) await refresh();return importChat()}),
    window.registerWebviewViewProvider('dalil.mentor',{resolveWebviewView(v){
      view=v
      const w=v.webview
      w.options={enableScripts:true,localResourceRoots:[ctx.extensionUri]}
      const nonce=randomBytes(16).toString('hex')
      const asset=name=>w.asWebviewUri(Uri.joinPath(ctx.extensionUri,name))
      w.onDidReceiveMessage(m=>receive(m).catch(e=>window.showErrorMessage(tr(e.message))))
      v.onDidDispose(()=>{if(view===v) { view=undefined; if (preview || handoff) job?.abort() }})
      w.html=`<!doctype html><html lang="${language}" dir="${language==='ar'?'rtl':'ltr'}"><head><meta charset="UTF-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${w.cspSource}; script-src 'nonce-${nonce}'">
        <link rel="stylesheet" href="${asset('style.css')}"></head><body>
        <div id="app"></div><script nonce="${nonce}" src="${asset('i18n.js')}"></script>
        <script nonce="${nonce}" src="${asset('sidebar.js')}"></script></body></html>`
    }}),
    {dispose:()=>job?.abort()}
  )
  if (ctx.extensionMode===vscode.ExtensionMode.Development) focus()
  if (ctx.extensionMode===vscode.ExtensionMode.Test)
    return {loaded,prepare,receive,setClipboard:mock=>{clipboard=mock},
      inspect:()=>({model:job?.model ?? projectModel(),language,state,board,preview,proposal,error,agent,chooser,handoff:handoff?.id,active:activeFile(),chat:chat()})}
}
module.exports={activate}
