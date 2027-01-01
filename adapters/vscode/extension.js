const vscode = require('vscode')
const {window,workspace,commands,Uri} = vscode
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {randomBytes} = require('node:crypto')
const {example, source, exercise} = require('./model')
const api = require('./review')

function activate(ctx) {
  const {subscriptions,workspaceState:store} = ctx
  const root = workspace.workspaceFolders?.[0]
  let view, job, preview = '', demoFile, editing = false
  let personal = store.get('personal')
  let demo = {ticket:example, checks:[], reviews:[]}
  let state = personal || demo
  let ready
  const loaded = new Promise(resolve => { ready = resolve })
  const draw = () => view?.webview.postMessage({...state,busy:!!job,personal:!!personal,
    project:state === demo ? 'Azekka' : root?.name})
  async function save() {
    draw()
    if (state === personal && personal.persist) await store.update('personal',personal)
  }
  async function define() {
    if (job || editing) return
    if (!root || workspace.workspaceFolders.length !== 1 || root.uri.scheme !== 'file')
      return window.showInformationMessage('Ouvre un seul dossier Git local pour définir un ticket.')
    editing = true
    try {
      const field = async (prompt,placeHolder) => (await window.showInputBox({prompt,placeHolder,
        validateInput:s => !s.trim() || s.length > 1000 ? 'Saisis entre 1 et 1 000 caractères.' : undefined}))?.trim()
      const title = await field('1/3 · Titre du ticket','Ajouter une dépense')
      if (!title) return
      const task = await field('2/3 · Objectif et consigne','Que doit faire la fonctionnalité ?')
      if (!task) return
      const criteria = (await field('3/3 · Critères séparés par des points-virgules','Montant positif ; Description obligatoire'))?.split(';').map(s=>s.trim()).filter(Boolean)
      if (!criteria?.length || criteria.length > 12) return window.showInformationMessage('Prévois 1 à 12 critères.')
      const choice = await window.showInformationMessage('Conserver le ticket et les retours dans VS Code sur cet ordinateur ?',
        {modal:true,detail:(personal ? 'Le ticket précédent et son historique seront remplacés. ' : '') +
        'Les diffs ne sont pas conservés par l’extension.'}, 'Conserver localement','Cette session')
      if (!choice) return
      await store.update('personal',undefined)
      personal = state = {ticket:{id:'Ticket',title,task,criteria},checks:[],reviews:[],persist:choice==='Conserver localement'}
      await save()
    } finally { editing = false }
  }
  function file() {
    if (!demoFile) {
      demoFile = Uri.file(path.join(fs.mkdtempSync(path.join(os.tmpdir(),'dalil-azekka-')),'expense_form.dart'))
      fs.writeFileSync(demoFile.fsPath,source,{flag:'wx'})
    }
    return demoFile
  }
  async function openDemo() {
    const doc = await workspace.openTextDocument(file())
    const line = Math.max(0,doc.getText().split('\n').findIndex(s=>s.includes('if (description')))
    await window.showTextDocument(doc,{preview:false,selection:doc.lineAt(line).range})
  }
  function dirty() {
    return workspace.textDocuments.some(doc=>doc.isDirty && (state===demo ?
      doc.uri.fsPath===demoFile?.fsPath : workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath===root.uri.fsPath))
  }
  async function review() {
    if (job || editing || state.done) return
    const controller = job = new AbortController()
    const {signal} = controller
    draw()
    let previewTab
    try {
      if (dirty()) throw Error('Enregistre tes modifications avant de lancer la revue.')
      let result, label, partial = false
      if (state===demo) {
        const text = fs.readFileSync(file().fsPath,'utf8')
        result = exercise(text)
        label = 'Exercice local'
      } else {
        const pick = await window.showQuickPick(['Changements en cours','Dernier commit'],{title:'Que doit examiner Codex ?'})
        if (!pick || signal.aborted) return
        const read = () => api.scope(root.uri.fsPath,pick==='Dernier commit',signal)
        const data = await read()
        if (!Object.keys(data.patches).length) throw Error('Aucun changement lisible dans ce périmètre.')
        partial = data.partial
        label = pick + (data.head ? ' · '+data.head.slice(0,7) : '')
        preview = api.request(state.ticket,state.reviews[0]?.findings,data)
        const uri = Uri.parse('dalil-preview:/Revue-'+Date.now()+'.txt')
        await window.showTextDocument(await workspace.openTextDocument(uri),{preview:true})
        previewTab = window.tabGroups.activeTabGroup.activeTab
        const send = await window.showWarningMessage((partial ? 'Revue partielle. ' : '') +
          'Vérifie l’aperçu. Envoyer ce contenu à Codex pour analyse ?', 'Envoyer à Codex','Annuler')
        if (send!=='Envoyer à Codex' || signal.aborted) return
        result = await api.codex(preview,state.ticket.criteria.length,partial,signal)
        if (dirty() || (await read()).snapshot !== data.snapshot)
          throw Error('Le code a changé. Relance la revue sur la nouvelle version.')
      }
      if (signal.aborted) return
      state.reviews.unshift({...result,label,partial,at:Date.now(),number:(state.reviews[0]?.number || 0)+1})
      state.reviews.length = Math.min(20,state.reviews.length)
      await save()
    } catch (e) {
      if (!signal.aborted) window.showErrorMessage(e.message)
    } finally {
      preview = ''
      if (previewTab?.input?.uri?.scheme==='dalil-preview') await window.tabGroups.close(previewTab).then(()=>{},()=>{})
      job = undefined
      draw()
    }
  }
  async function receive({action,index}) {
    if(action==='ready') { ready(); return draw() }
    if(action==='cancel') return job?.abort()
    if(job || editing) return
    if(action==='review') return review()
    if(action==='define') return define()
    if(action==='file' && state===demo) return openDemo()
    if(action==='switch') state = state===demo ? personal || demo : demo
    if(action==='toggle' && Number.isInteger(index) && index>=0 && index<state.ticket.criteria.length)
      state.checks[index] = !state.checks[index]
    if(action==='finish' && state.reviews[0]?.checks.every(c=>c==='ok') && !state.reviews[0].findings.length) state.done=true
    if(action==='reopen') state.done=false
    await save()
  }
  const focus = () => commands.executeCommand('dalil.mentor.focus')
  subscriptions.push(
    workspace.registerTextDocumentContentProvider('dalil-preview',{provideTextDocumentContent:()=>preview}),
    commands.registerCommand('dalil.open',focus),
    commands.registerCommand('dalil.review',async()=>{await focus(); await review()}),
    commands.registerCommand('dalil.ticket',async()=>{await focus(); await define()}),
    window.registerWebviewViewProvider('dalil.mentor',{resolveWebviewView(v){
      view=v
      const w=v.webview
      w.options={enableScripts:true,localResourceRoots:[ctx.extensionUri]}
      const nonce=randomBytes(16).toString('hex')
      const asset=name=>w.asWebviewUri(Uri.joinPath(ctx.extensionUri,name))
      w.onDidReceiveMessage(m=>receive(m).catch(e=>window.showErrorMessage(e.message)))
      v.onDidDispose(()=>{if(view===v) view=undefined})
      w.html=`<!doctype html><html lang="fr"><head><meta charset="UTF-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${w.cspSource}; script-src 'nonce-${nonce}'">
        <link rel="stylesheet" href="${asset('style.css')}"></head><body>
        <div id="app"></div><script nonce="${nonce}" src="${asset('sidebar.js')}"></script></body></html>`
    }}),
    {dispose:()=>job?.abort()}
  )
  if(ctx.extensionMode===vscode.ExtensionMode.Development) focus().then(() => {
    if (!root && !personal) return openDemo()
  })
  if (ctx.extensionMode===vscode.ExtensionMode.Test) return {loaded, demoReview:()=>demo.reviews[0]}
}
module.exports={activate}
