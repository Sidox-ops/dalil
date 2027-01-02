const {translate} = require('./i18n')
const {randomBytes} = require('node:crypto')
const name = 'Copier-coller'

function request(kind, prompt, language='fr') {
  const id = randomBytes(16).toString('hex')
  if (kind === 'chat') return {id,kind,prompt:[prompt,translate(language,'Réponds directement en texte simple.')].join('\n')}
  if (!['review','plan'].includes(kind)) throw Error('Demande inconnue.')
  const schema = require('./'+kind+'.schema.json')
  const format = {...schema,required:['requestId', ...schema.required],
    properties:{requestId:{type:'string',const:id},...schema.properties}}
  return {id,kind,prompt:[prompt,
    'Réponds uniquement par un objet JSON valide respectant le schéma suivant. Pas de commentaire ni de Markdown.',
    'Inclus le champ "requestId": "'+id+'" à la racine de ta réponse.',
    JSON.stringify(format)].join('\n')}
}

// Only the keywords used by the bundled plan and review schemas.
function validate(schema, value, tr, path='') {
  const fail=reason=>{throw Error('JSON · '+(path || tr('racine'))+' — '+tr(reason))}
  switch(schema.type) {
    case 'object':
      if(!value || typeof value!=='object' || Array.isArray(value)) fail('objet attendu.')
      for(const key of schema.required) {
        const field=path ? path+'.'+key : key
        if(!Object.hasOwn(value,key)) throw Error('JSON · '+field+' — '+tr('champ obligatoire manquant.'))
        validate(schema.properties[key],value[key],tr,field)
      }
      if(Object.keys(value).length!==schema.required.length)
        fail(tr('champ inattendu. Champs autorisés')+' : '+schema.required.join(', ')+'.')
      break
    case 'array':
      if(!Array.isArray(value)) fail('tableau attendu.')
      value.forEach((item,index)=>validate(schema.items,item,tr,path+'['+index+']'))
      break
    case 'integer':
      if(!Number.isSafeInteger(value)) fail('nombre entier attendu.')
      break
    case 'boolean':
      if(typeof value!=='boolean') fail('true ou false attendu.')
      break
    case 'string':
      if(schema.enum && !schema.enum.includes(value)) fail(tr('valeurs autorisées')+' : '+schema.enum.join(', ')+'.')
      if(typeof value!=='string') fail('texte attendu.')
      break
    default: fail('schéma non pris en charge.')
  }
}

function response(request, text, language='fr') {
  if (typeof text!=='string' || !text.trim() || text.length>100000 || text.trim()===request.prompt.trim())
    throw Error('Colle uniquement la réponse.')
  if (request.kind==='chat') {
    if(text.length>12000) throw Error('Demande une réponse plus courte.')
    return {answer:text.trim()}
  }
  let value
  try {
    const fenced=text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i)
    value=JSON.parse(fenced ? fenced[1] : text.trim())
  } catch { throw Error('JSON illisible. Copie tout le bloc JSON, accolades comprises.') }
  if(value?.requestId!==request.id)
    throw Error('L’identifiant requestId est absent ou incorrect. Reprends la réponse à cette demande.')
  const {requestId,...payload}=value
  validate(require('./'+request.kind+'.schema.json'),payload,key=>translate(language,key))
  if(request.kind==='plan' && !payload.tickets.length)
    throw Error('JSON · tickets — au moins un ticket attendu.')
  return payload
}
module.exports={name,request,response}
