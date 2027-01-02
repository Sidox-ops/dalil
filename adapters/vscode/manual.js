const {randomBytes} = require('node:crypto')
const name = 'Copier-coller'

function request(kind, prompt) {
  const id = randomBytes(16).toString('hex')
  if (kind === 'chat') return {id,kind,prompt:prompt+'\nRéponds directement en français, en texte simple.'}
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
function matches(schema, value) {
  switch(schema.type) {
    case 'object':
      return value !== null && typeof value==='object' && !Array.isArray(value) &&
        Object.keys(value).length===schema.required.length &&
        schema.required.every(k=>Object.hasOwn(value,k) && matches(schema.properties[k],value[k]))
    case 'array': return Array.isArray(value) && value.every(item=>matches(schema.items,item))
    case 'integer': return Number.isSafeInteger(value)
    default: return typeof value===schema.type && (!schema.enum || schema.enum.includes(value))
  }
}

function response(request, text) {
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
    throw Error('L’identifiant ne correspond pas. Reprends la réponse à cette demande.')
  if(request.kind==='plan' && (!Array.isArray(value.tickets) || !value.tickets.length || !value.project))
    throw Error('Projet ou tickets manquants dans la réponse.')
  const {requestId,...payload}=value
  if(!matches(require('./'+request.kind+'.schema.json'),payload))
    throw Error('Format JSON incorrect. Vérifie les champs et leurs types dans la réponse.')
  return payload
}
module.exports={name,request,response}
