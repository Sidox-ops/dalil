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
  console.log('DALIL_SMOKE_OK')
}
