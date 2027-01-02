const {execFile} = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const skill = fs.existsSync(path.join(__dirname,'core/scripts/backlog.py'))
  ? path.join(__dirname,'core') : path.resolve(__dirname,'../../dalil')
const rules = name => fs.readFileSync(path.join(skill,'references',name+'.md'),'utf8')
function binary(name) {
  const candidates = [
    ...(name === 'codex' ? ['/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'] : []),
    ...['/opt/homebrew/bin','/usr/local/bin',path.join(os.homedir(),'.local/bin'),
      ...(process.env.PATH || '').split(path.delimiter)].filter(p=>path.isAbsolute(p)).map(p=>path.join(p,name))
  ]
  return candidates.find(p=>{try { fs.accessSync(p,fs.constants.X_OK); return true } catch {return false}})
}
function run(name, args, {cwd=os.homedir(),signal,input='',timeout=180000,helper=false}={}) {
  const bin = binary(name)
  if (!bin) throw Error(name+' introuvable. Vérifie son installation et redémarre VS Code.')
  return new Promise((resolve,reject)=>{
    const child = execFile(bin,args,{cwd,signal,timeout,maxBuffer:4*1024*1024},(err,out,stderr)=>{
      if (!err) return resolve(out)
      let message = 'Échec de '+name+'. Vérifie la connexion et les droits du client local.'
      if(helper) {
        message = 'Opération locale impossible. Vérifie Python 3.10+, Git et les droits du dossier.'
        try { message=JSON.parse(out).error || message } catch {}
      } else if (/model .*not found/i.test(stderr+out)) message='Modèle indisponible. Choisis un modèle installé dans le menu Dalil.'
      else if (/quota|usage limit|rate limit/i.test(stderr)) message='Limite de requêtes atteinte.'
      else if (/unauthorized|authentication|401|login required|not logged in/i.test(stderr+out)) message=name==='claude'
        ? 'Claude Code est déconnecté. Choisis Copier-coller dans le menu du mentor.'
        : 'Connecte-toi au client '+name+' puis réessaie.'
      if(err.killed) message='Délai dépassé. Réessaie avec un périmètre plus petit.'
      reject(Error(message))
    })
    child.stdin.on('error',()=>{})
    child.stdin.end(input)
  })
}
async function python(script,args,data,signal) {
  const out=await run('python3',['-I','-B',script,...args],{helper:true,input:JSON.stringify(data),signal,timeout:30000})
  return JSON.parse(out)
}
function board(repo, action='show', data={}) {
  return python(path.join(skill,'scripts/backlog.py'),[action,'--repo',repo,
    ...(['validate','show'].includes(action)?[]:['--confirm'])],data)
}
module.exports={skill,rules,binary,run,python,board}
