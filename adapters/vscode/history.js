const {spawn}=require('node:child_process')
const os=require('node:os')
const path=require('node:path')
const {binary,python}=require('./runtime')

function codex(repo,selected,signal) {
  const bin=binary('codex')
  if(!bin) throw Error('Installe le client Codex pour importer ses conversations.')
  return new Promise((resolve,reject)=>{
    const app=spawn(bin,['app-server','--listen','stdio://'],{cwd:os.homedir(),stdio:['pipe','pipe','ignore']})
    const timer=setTimeout(()=>end(),18000)
    const abort=()=>end()
    let buffer='',finished=false
    function end(result) {
      if(finished) return
      finished=true
      signal?.removeEventListener('abort',abort)
      clearTimeout(timer)
      app.stdin.end()
      app.kill()
      if(result) resolve(result)
      else reject(Error('Historique Codex inaccessible. Tu peux coller la consigne dans le cadrage.'))
    }
    const send=(method,params,id)=>app.stdin.write(JSON.stringify({method,params,id})+'\n')
    signal?.addEventListener('abort',abort,{once:true})
    if(signal?.aborted) return end()
    app.on('error',abort)
    app.on('exit',abort)
    app.stdin.on('error',abort)
    app.stdout.setEncoding('utf8')
    app.stdout.on('data',chunk=>{
      buffer+=chunk
      if(buffer.length>16*1024*1024) return end()
      const lines=buffer.split('\n')
      buffer=lines.pop()
      for(const line of lines) {
        if(finished) break
        try {
          const r=JSON.parse(line)
          if(r.error) return end()
          if(r.id===1) {
            send('initialized',{})
            send('thread/list',{limit:50,cwd:repo,useStateDbOnly:true,sortKey:'updated_at'},2)
          }
          if(r.id===2) {
            const threads=r.result.data.filter(t=>t.cwd===repo)
            if(!selected) return end(threads.map(t=>({id:t.id,at:t.updatedAt,name:t.name?.slice(0,90)})))
            if(!threads.some(t=>t.id===selected)) return end()
            send('thread/turns/list',{threadId:selected,sortDirection:'desc',limit:16,itemsView:'full'},3)
          }
          if(r.id===3) return end(r.result.data.reverse().flatMap(t=>t.items || [])
            .filter(i=>i.type==='agentMessage' && i.text).map(i=>i.text))
        } catch {return end()}
      }
    })
    send('initialize',{clientInfo:{name:'dalil',title:'Dalil',version:require('./package.json').version},capabilities:{experimentalApi:true}},1)
  })
}
async function read(agent,repo,selected,signal) {
  if(agent==='Codex') return codex(repo,selected,signal)
  return (await python(path.join(__dirname,'history.py'),[],{agent,repo,selected},signal)).result
}
function excerpts(replies) {
  const text=replies.slice(-16).join('\n\n').replace(/```[\s\S]*?(?:```|$)/g,'[extrait retiré]')
    .replace(/\]\((?:\/|file:)[^)]*\)/g,']').replace(/\/(?:Users|home)\/[^\s]+/g,'[chemin]')
    .replace(/[a-z]:[\\/][^\s]+/gi,'[chemin]')
    .split('\n').filter(l=>!/(?:token|secret|password|api[_-]?key|authorization|BEGIN .*PRIVATE KEY|github_pat_|gh[pousr]_|sk-\w{10})/i.test(l))
    .join('\n').trim().slice(-16000)
  if(!text) throw Error('Aucun texte de mentor récupérable dans cette conversation.')
  return text
}
module.exports={read,excerpts}
