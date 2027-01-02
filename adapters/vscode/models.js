const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')

const keys={Codex:'codexModel','Claude Code':'claudeModel',Hermes:'hermesModel'}
const valid=id=>typeof id==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,119}$/.test(id)

function selected(store,agent) {
  const id=Object.hasOwn(keys,agent) && store.get(keys[agent])
  return valid(id)?id:''
}

function flags(model) {
  if(!model) return []
  if(!valid(model)) throw Error('Identifiant de modèle invalide.')
  return ['--model',model]
}

// Suggestions only. Never infer the active model from the order of the cache.
async function suggestions(agent,home=process.env.CODEX_HOME || path.join(os.homedir(),'.codex')) {
  if(agent==='Claude Code') return ['haiku','sonnet','opus']
  if(agent!=='Codex' || !path.isAbsolute(home)) return []
  try {
    const file=path.join(home,'models_cache.json')
    const info=await fs.lstat(file)
    if(!info.isFile() || info.size>8*1024*1024) return []
    const {models}=JSON.parse(await fs.readFile(file,'utf8'))
    return models.filter(m=>m?.visibility==='list' && valid(m.slug)).map(m=>m.slug)
  } catch { return [] }
}

async function pick(window,agent,current,once,tr) {
  const title=agent+' · '+tr(once?'Modèle pour cette demande':'Modèle pour ce projet')
  const ids=new Set([current,...await suggestions(agent)])
  ids.delete('')
  const options=[
    ...Array.from(ids,id=>({label:id,id})),
    {label:tr('Choix du client'),id:''},
    {label:tr('Saisir un identifiant…')}
  ]
  const choice=await window.showQuickPick(options.map(o=>({...o,picked:o.id===current,
    description:o.id===current?tr('Sélection actuelle'):undefined})),{title,placeHolder:tr('Choisis un modèle disponible sur ton compte.')})
  if(!choice || choice.id!==undefined) return choice?.id
  const value=await window.showInputBox({title,value:current,prompt:tr('Identifiant exact du modèle'),
    validateInput:id=>valid(id)?undefined:tr('Identifiant de modèle invalide.')})
  if(valid(value)) return value
}
module.exports={keys,selected,flags,suggestions,pick}
