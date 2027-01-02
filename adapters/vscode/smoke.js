const vscode = require('vscode')
const assert = require('node:assert/strict')
const {setTimeout: wait} = require('node:timers/promises')

async function until(predicate) {
  for (let i=0; i<160; i++) {
    if (predicate()) return
    await wait(50)
  }
  throw Error('Timed out waiting for the sidebar')
}
exports.run = async () => {
  const ext = vscode.extensions.getExtension('sidox-ops.dalil-mentor')
  assert(ext)
  const api = await ext.activate()
  await vscode.commands.executeCommand('dalil.open')
  await Promise.race([api.loaded,new Promise((_,reject)=>setTimeout(()=>reject(Error('Webview timeout')),8000))])
  assert.equal(api.inspect().state.ticket,null)
  assert.deepEqual(api.inspect().state.reviews,[])
  const root = vscode.workspace.workspaceFolders?.[0]
  if (root) {
    const uri = vscode.Uri.joinPath(root.uri,'lib.rs')
    const doc = await vscode.workspace.openTextDocument(uri)
    await vscode.window.showTextDocument(doc)
    await until(()=>api.inspect().active==='lib.rs')
    const pending = api.prepare('file')
    await until(()=>api.inspect().preview || api.inspect().error)
    const {preview,error}=api.inspect()
    assert.equal(error,'')
    assert.deepEqual(preview.files,['lib.rs'])
    assert.equal(preview.patches['file:lib.rs'],doc.getText())
    await api.receive({action:'cancel'})
    await pending
    assert.equal(api.inspect().preview,undefined)
    assert.deepEqual(api.inspect().state.reviews,[])
    const fixture={id:'DEMO-1',title:'A title',task:'Explain this source file.',criteria:['A test case'],dependsOn:[]}
    const planning=!api.inspect().board.standalone
    if(planning) {
      await api.receive({action:'manual',ticket:fixture})
      assert.equal(api.inspect().proposal.tickets[0].id,fixture.id)
      await api.receive({action:'discard'})
      assert.equal(api.inspect().board.revision,'empty')
      const plan=api.receive({action:'plan',goal:'Read a book'})
      await until(()=>api.inspect().preview || api.inspect().error)
      assert.match(api.inspect().preview.prompt,/Read a book/)
      await api.receive({action:'cancel'})
      await plan
      assert.equal(api.inspect().board.revision,'empty')
    }
    // Exercise Copy-paste without touching the user's clipboard or invoking an agent.
    let copied,lastPrompt
    api.setClipboard({writeText:async text=>{copied=text}})
    const {receive,inspect}=api
    if(!inspect().chooser) await receive({action:'agent'})
    const options=inspect().chooser.options
    assert.deepEqual(options.map(o=>o.label),['Codex','Claude Code','Hermes','Copier-coller'])
    assert(options.slice(0,3).every(o=>o.description.startsWith('Connexion agentique')))
    assert.equal(options[3].notice,undefined)
    assert.doesNotMatch(options[3].description,/Claude|Free|gratuit/i)
    await receive({action:'selectAgent',id:'Copier-coller'})
    assert.equal(inspect().agent,'Copier-coller')
    async function copyPreview() {
      await until(()=>inspect().preview || inspect().error)
      assert.equal(inspect().error,'')
      const expected=inspect().preview.prompt
      assert.equal(copied,undefined)
      await receive({action:'send'})
      await until(()=>inspect().handoff || inspect().error)
      assert.equal(inspect().error,'')
      assert.equal(copied,expected)
      lastPrompt=copied
      copied=undefined
      return inspect().handoff
    }
    const question=receive({action:'chat',text:'Que vérifier ?'})
    let id=await copyPreview()
    await receive({action:'reply',id:'other',text:'Wrong thread'})
    assert.equal(inspect().chat.length,0)
    await receive({action:'reply',id,text:'Vérifie le cas vide.'})
    await question
    assert.equal(inspect().chat.at(-1).text,'Vérifie le cas vide.')
    if(planning) {
      const roadmap=receive({action:'plan',goal:'Review a function'})
      id=await copyPreview()
      await receive({action:'reply',id,text:'{broken'})
      await until(()=>inspect().error)
      assert.match(inspect().error,/JSON/)
      assert.equal(inspect().proposal,undefined)
      await receive({action:'reply',id,text:JSON.stringify({requestId:id,
        project:{name:'Example',description:'Practice',stack:['Rust'],learningGoals:[]},tickets:[fixture]})})
      await roadmap
      assert.equal(inspect().proposal.tickets[0].id,fixture.id)
      assert.equal(inspect().board.revision,'empty')
      await receive({action:'discard'})
    }
    const review=api.prepare('file')
    id=await copyPreview()
    assert(lastPrompt.includes(doc.getText().trim()))
    const reply={summary:'Check count()',checks:[],findings:[]}
    await receive({action:'reply',id,text:JSON.stringify({...reply,requestId:'old'})})
    await until(()=>inspect().error)
    assert.match(inspect().error,/identifiant/)
    assert.equal(inspect().state.reviews.length,0)
    await receive({action:'reply',id,text:JSON.stringify({...reply,requestId:id})})
    await review
    assert.equal(inspect().state.reviews[0].summary,reply.summary)
    assert.equal(inspect().state.reviews[0].agent,'Copier-coller')
    const cancelled=api.prepare('file')
    await copyPreview()
    await receive({action:'cancel'})
    await cancelled
    assert.equal(inspect().handoff,undefined)
    assert.equal(inspect().state.reviews.length,1)
    // A changed buffer must invalidate the request, even with the correct ID.
    const stale=api.prepare('file')
    id=await copyPreview()
    const editor=vscode.window.activeTextEditor
    assert.equal(editor.document,doc)
    assert(await editor.edit(edit=>edit.insert(new vscode.Position(0,0),'// modified\n')))
    await receive({action:'reply',id,text:JSON.stringify({...reply,requestId:id})})
    await stale
    assert.match(inspect().error,/enregistre|changé/)
    assert.equal(inspect().state.reviews.length,1)
    await vscode.window.showTextDocument(doc)
    await vscode.commands.executeCommand('undo')
    await until(()=>!doc.isDirty)
    assert.equal(doc.isDirty,false)
    // Only opt into shared writes for an explicitly disposable smoke project.
    if(planning && process.env.DALIL_SMOKE_PROJECT===root.uri.fsPath) {
      assert.equal(inspect().board.revision,'empty')
      await receive({action:'manual',ticket:fixture})
      await receive({action:'accept',id:fixture.id})
      assert.equal(inspect().state.ticket.id,fixture.id)
      const current=api.prepare('file')
      id=await copyPreview()
      const answer=check=>receive({action:'reply',id,text:JSON.stringify({...reply,requestId:id,checks:[check]})})
      await answer('OK')
      await until(()=>inspect().error)
      assert.match(inspect().error,/checks\[0\]/)
      await answer('ok')
      await current
      await receive({action:'finish',id:fixture.id})
      assert.equal(inspect().board.tickets[0].status,'done')
      await receive({action:'reopen',id:fixture.id})
      assert.equal(inspect().board.tickets[0].status,'paused')
    }
  }
  console.log('DALIL_SMOKE_OK')
}
