const {execFile} = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const skill = fs.existsSync(path.join(__dirname,'core/scripts/backlog.py'))
  ? path.join(__dirname,'core') : path.resolve(__dirname,'../../dalil')
const rules = name => fs.readFileSync(path.join(skill,'references',name+'.md'),'utf8')
const {candidates,interpreters}=require('./executables')
let workspaceRoot=()=>undefined
function setWorkspaceRoot(getRoot) { workspaceRoot=getRoot }
function binary(name) { return candidates(name,workspaceRoot())[0] }
function run(name, args, {cwd=os.homedir(),signal,input='',timeout=180000,helper=false,bin=binary(name)}={}) {
  if (!bin) throw Error(name+' introuvable. Vérifie le PATH et redémarre VS Code, ou choisis Copier-coller.')
  return new Promise((resolve,reject)=>{
    const child = execFile(bin,args,{cwd,windowsHide:true,signal,timeout,maxBuffer:4*1024*1024},(err,out,stderr)=>{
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
let cached
async function interpreter() {
  const root=workspaceRoot()
  if(cached && cached.root===root) return cached.command
  for(const [bin,...args] of interpreters(root)) {
    try {
      const version=await run('Python',[...args,'-c','import sys; print(sys.version_info[:2] >= (3,10) and sys.version_info.major == 3)'],
        {bin,timeout:4000})
      if(version.trim()==='True') {
        cached={root,command:[bin,...args]}
        return cached.command
      }
    } catch {}
  }
}
const missing='Python 3.10+ introuvable. Vérifie le PATH puis redémarre VS Code.'
async function python(script,args,data,signal) {
  const command=await interpreter()
  if(!command) throw Error(missing)
  const [bin,...flags]=command
  const out=await run('Python',[...flags,script,...args],{bin,helper:true,input:JSON.stringify(data),signal,timeout:30000})
  try {return JSON.parse(out)} catch {throw Error('Réponse locale illisible. Vérifie ton installation de Dalil.')}
}
async function board(repo, action='show', data={}) {
  if(action==='show' && !await interpreter()) {
    if(fs.lstatSync(path.join(repo,'.dalil'),{throwIfNoEntry:false}))
      throw Error(missing+' Impossible de vérifier le parcours existant.')
    return {revision:'no-python',standalone:missing,project:null,tickets:[],blocked:{},active:null}
  }
  return python(path.join(skill,'scripts/backlog.py'),[action,'--repo',repo,
    ...(['validate','show'].includes(action)?[]:['--confirm'])],data)
}
module.exports={skill,rules,binary,run,python,board,setWorkspaceRoot}
