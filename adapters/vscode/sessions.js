const { createHash } = require('node:crypto')
function key(ticket) {
  if(!ticket) return 'standalone'
  const {status,...content}=ticket
  return 'ticket.'+createHash('sha256').update(JSON.stringify(content)).digest('hex')
}
function canFinish(ticket,r) {
  return !!ticket && !!r && !r.partial && r.checks.length===ticket.criteria.length &&
    r.checks.every(c=>c==='ok') && !r.findings.some(f=>f.blocking!==false)
}
function sessionStore(store) {
  const memory=new Map()
  function open(board) {
    const ticket=board.tickets.find(t=>t.id===board.active) || null
    const id=key(ticket)
    if(!memory.has(id)) memory.set(id,store.get(id) || {checks:[],reviews:[]})
    return {...memory.get(id),ticket}
  }
  async function save(state,persist) {
    const id=key(state.ticket)
    const value={checks:state.checks,reviews:state.reviews}
    memory.set(id,value)
    if(state.ticket) await store.update(id,persist ? value : undefined)
  }
  return {open,save}
}
module.exports={sessionStore,canFinish,key}
