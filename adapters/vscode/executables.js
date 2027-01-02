const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

function inside(root, file) {
  const relative=path.relative(root,file)
  return !path.isAbsolute(relative) && relative!=='..' && !relative.startsWith('..'+path.sep)
}

// Never search the current directory implicitly or invoke shell wrappers.
function candidates(name, repo, directories) {
  const windows=process.platform==='win32'
  const home=os.homedir()
  const dirs=directories || [
    ...(process.env.PATH || '').split(path.delimiter),
    path.join(home,'.local','bin'),
    ...(windows ? [] : ['/opt/homebrew/bin','/usr/local/bin','/usr/bin']),
    ...(process.platform==='darwin' && name==='codex' ?
      ['/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin','/Applications/Codex.app/Contents/Resources'] : [])
  ]
  const found=new Set()
  for(const dir of dirs) {
    if(!path.isAbsolute(dir)) continue
    const file=path.join(dir,windows ? name+'.exe' : name)
    try {
      if(!fs.statSync(file).isFile()) continue
      fs.accessSync(file,fs.constants.X_OK)
      if(repo && (inside(repo,file) || inside(fs.realpathSync(repo),fs.realpathSync(file)))) continue
      found.add(file)
    } catch {}
  }
  return [...found]
}

function interpreters(repo) {
  const names=process.platform==='win32'?['py','python3','python']:['python3','python']
  return names.flatMap(name=>candidates(name,repo).map(file=>[file,...(name==='py'?['-3']:[]),'-I','-B','-X','utf8']))
}
module.exports={candidates,interpreters,inside}
