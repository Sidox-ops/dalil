const vscode = require('vscode')
const assert = require('node:assert/strict')
exports.run = async () => {
  const ext = vscode.extensions.getExtension('sidox-ops.dalil-mentor')
  assert(ext)
  const api = await ext.activate()
  await vscode.commands.executeCommand('dalil.open')
  await Promise.race([api.loaded,new Promise((_,reject)=>setTimeout(()=>reject(Error('Webview timeout')),8000))])
  await vscode.commands.executeCommand('dalil.review')
  assert.deepEqual(api.demoReview().checks,['ok','fix','ok','ok'])
  console.log('DALIL_SMOKE_OK')
}
