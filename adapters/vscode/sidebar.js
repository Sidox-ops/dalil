const api = acquireVsCodeApi()
const app = document.querySelector('#app')
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const paths = {
  folder:'M2 5h7l2 2h11v13H2z',
  arrow:'M5 12h14m-6-6 6 6-6 6',
  code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  check:'M4 13l5 5L20 6',
  history:'M3 5v6h6M3 11a9 9 0 1 1 2 7m7-11v6l4 2',
  compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 8l-2.5 5.5L8 16l2.5-5.5z'
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
let state, tab='ticket'
const post = (action,index) => api.postMessage({action,index})
function report(r) {
  return `<div class="meta">${esc(r.label)} · ${new Date(r.at).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</div>
    <p>${esc(r.summary)}</p>
    <div class="score">${r.checks.filter(c=>c==='ok').length}/${r.checks.length} critères vérifiés${r.partial?' · Revue partielle':''}</div>
    ${r.findings.map(f=>`<article><b>${esc(f.title)}</b><p>${esc(f.detail)}</p>
      <strong>À essayer</strong><p>${esc(f.test)}</p>
      <details><summary>Un indice</summary><p>${esc(f.hint)}</p></details></article>`).join('')}
    <small>Lecture statique · Tests non exécutés</small>`
}
function render() {
  const {ticket:t,checks,reviews,busy,done,project,personal} = state
  const last = reviews[0]
  const finish = last && !last.findings.length && last.checks.every(c=>c==='ok')
  const action = busy?'cancel':done?'reopen':finish?'finish':'review'
  const title = busy?'Annuler la revue':done?'Rouvrir le ticket':finish?'Terminer le ticket':last?'Faire revoir ma correction':'Lancer une revue'
  const focused = document.activeElement?.dataset?.action
  const before = app.querySelector('main')?.scrollTop || 0
  const same = app.dataset.tab===tab && app.dataset.title===t.title
  app.dataset.tab=tab
  app.dataset.title=t.title
  app.innerHTML=`
    <header>${icon('folder')}<b>${esc(project)}</b><span>${t.demo?'Exercice local':'Codex'}</span>
    <details id="menu"><summary aria-label="Options du ticket">•••</summary><section>
      <button data-action="define">${personal?'Remplacer mon ticket':'Définir mon ticket'}</button>
      ${personal?`<button data-action="switch">${t.demo?'Revenir à mon ticket':'Ouvrir l’exercice'}</button>`:''}
    </section></details></header>
    <div class="identity"><div class="row"><strong>${esc(t.id)}</strong><span>·</span>${done?'Terminé':busy?'Revue en cours':last?.checks.includes('fix')?'À corriger':'En cours'}</div>
    <h1>${esc(t.title)}</h1></div>
    <nav><button data-action="ticket" aria-pressed="${tab==='ticket'}">Ticket</button>
    <button data-action="reviews" aria-pressed="${tab==='reviews'}">Revues <span>${reviews.length}</span></button></nav>
    <main>
    ${tab==='ticket'?`
      ${t.objective?`<h2>Objectif</h2><p>${esc(t.objective)}</p>`:''}
      <h2>Consigne</h2><p>${esc(t.task)}</p>
      <h2>Critères d’acceptation <span>${checks.filter(Boolean).length}/${t.criteria.length}</span></h2>
      ${t.criteria.map((c,i)=>`<label><input type="checkbox" data-index="${i}" ${checks[i]?'checked':''} ${busy||done?'disabled':''}>
        <span>${esc(c)}${last?`<small class="${last.checks[i]}">${({ok:'✓ Vérifié',fix:'À corriger',unknown:'À vérifier'})[last.checks[i]]}</small>`:''}</span></label>`).join('')}
      <small>Les cases indiquent ton suivi personnel.</small>
      ${t.demo?`<details><summary>${icon('compass')} Un indice ?</summary><p>Que se passe-t-il si la description ne contient que des espaces ?</p></details>`:''}
      ${last?`<button class="link" data-action="reviews">${icon('history')} Revue #${last.number} · ${last.checks.filter(s=>s==='ok').length}/${t.criteria.length} vérifiés ${icon('arrow')}</button>`:''}
    `:last?`<h2>Revue #${last.number}</h2>${report(last)}
      ${reviews.slice(1).map(r=>`<details><summary>${icon('history')} Revue #${r.number}</summary>${report(r)}</details>`).join('')}`:
      '<h2>Aucune revue</h2><p>La première revue du ticket apparaîtra ici.</p>'}
    </main>
    <footer>
    ${busy?'<div role="status">Revue en cours…</div>':t.demo?`<button class="link" data-action="file">${icon('code')} expense_form.dart ${icon('arrow')}</button>`:''}
    <button class="primary" data-action="${action}">${finish&&!done?icon('check'):''}${title}</button>
    ${finish&&!done&&!busy?'<button data-action="review">Relancer une revue</button>':''}
    </footer>`
  if(same) app.querySelector('main').scrollTop=before
  if(focused) app.querySelector('[data-action="'+focused+'"]')?.focus({preventScroll:true})
}
window.addEventListener('message',({data})=>{
  const prior=state
  state=data
  if(prior?.ticket.title!==data.ticket.title || prior?.ticket.demo!==data.ticket.demo || (data.done && !prior?.done)) tab='ticket'
  else if(data.reviews[0]?.at!==prior.reviews[0]?.at) tab='reviews'
  const i=document.activeElement?.dataset?.index
  render()
  if(i) app.querySelector('[data-index="'+i+'"]')?.focus({preventScroll:true})
})
app.onclick=e=>{
  const action=e.target.closest('button')?.dataset.action
  if(!e.target.closest('summary')) app.querySelector('#menu').open=false
  if(!action) return
  if(['ticket','reviews'].includes(action)){ tab=action; render() }
  else post(action)
}
app.onchange=e=>post('toggle',Number(e.target.dataset.index))
document.onkeydown=e=>{if(e.key==='Escape') app.querySelector('#menu').open=false}
post('ready')
