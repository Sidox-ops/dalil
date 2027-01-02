const api = acquireVsCodeApi()
const app = document.querySelector('#app')
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const paths = {
  terminal:'M4 5l7 7-7 7m9-1h7',
  copy:'M9 8h12v13H9zM15 5V3H3v12h3',
  review:'M13 4H3v16h16V11M10 14l1-4 8-8 3 3-8 8z',
  down:'M6 9l6 6 6-6',
  bulb:'M9 21h6m-6-4c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9z',
  chat:'M3 4h18v13H9l-6 4zM7 9h10M7 13h7',
  folder:'M2 5h7l2 2h11v13H2z',
  arrow:'M5 12h14m-6-6 6 6-6 6',
  code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  check:'M4 13l5 5L20 6',
  history:'M3 5v6h6M3 11a9 9 0 1 1 2 7m7-11v6l4 2',
  compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 8l-2.5 5.5L8 16l2.5-5.5z'
}
const icon = name => `<svg class="${name}" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
const tr = key => DalilI18n.translate(state.language,key)
function languagePicker() {
  const options=Object.entries(DalilI18n.languages).map(([code,name])=>
    `<option lang="${code}" value="${code}" ${state.language===code?'selected':''}>${name}</option>`).join('')
  return `<label class="language">${tr('Langue')}<select id="language" ${state.busy?'disabled':''}>${options}</select></label>`
}
let state, editingDraft, tab='ticket'
const post = (action,index) => api.postMessage({action,index})
function modelName(id) {
  return id ? `<bdi dir="ltr">${esc(id)}</bdi>` : tr('Choix du client')
}
function modelButton(once=false) {
  const label=tr(once?'Modèle pour cette demande':'Modèle')
  return btn('model',`<span>${label} · ${modelName(state.model)}</span>${icon('down')}`,'','model')
}
function report(r) {
  const important=r.findings.filter(f=>f.blocking!==false).length
  const suggestions=r.findings.length-important
  const count=r.checks.filter(c=>c==='ok').length
  return `<div class="meta">${esc(displayName(r.agent || 'Codex'))}${r.model?' · '+modelName(r.model):''} · ${esc(r.label)} · ${new Date(r.at).toLocaleString(state.language,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</div>
    <div class="panel recap">
      ${r.checks.length?`<strong>${tr('Critères vérifiés')} · ${count}/${r.checks.length}</strong>`:''}
      <p>${esc(r.summary)}</p>
      ${r.findings.length?`<div class="badges">${important?`<span class="badge issue">${tr('Corrections')} · ${important}</span>`:''}
      ${suggestions?`<span class="badge advice">${tr('Suggestions')} · ${suggestions}</span>`:''}</div>`:''}
    </div>
    ${r.partial?`<small>${tr('Revue partielle')} · ${tr('Certains fichiers ou passages ont été exclus.')}</small>`:''}
    ${r.files?.length?`<details class="scope"><summary>${tr('Fichiers examinés')} (${r.files.length})</summary>${r.files.map(s=>`<div class="filename">${esc(s)}</div>`).join('')}</details>`:''}
    ${r.findings.map((f,i)=>`<details class="panel finding" data-key="finding-${r.number}-${i}" ${f.blocking!==false?'open':''}>
      <summary><span><span class="badge ${f.blocking===false?'advice':'issue'}">${f.blocking===false?tr('Suggestion'):tr('À corriger')}</span><b>${esc(f.title)}</b></span></summary>
      ${f.file?`<button class="link source" title="${tr('Voir dans le code')}" data-action="jump" data-index="${i}" data-number="${r.number}">${icon('code')}<span>${esc(f.file)}${f.line?':'+f.line:''}</span> ${icon('arrow')}</button>`:''}
      <p>${esc(f.detail)}</p><strong>${tr('Pour vérifier')}</strong><p>${esc(f.test)}</p>
      <details><summary>${icon('bulb')} ${tr('Piste du mentor')}</summary><p>${esc(f.hint)}</p></details></details>`).join('')}
    <small>${tr('Lecture statique · Tests non exécutés')}</small>`
}
const btn=(action,text,id='',cls='')=>`<button class="${cls}" data-action="${action}" data-id="${esc(id)}">${text}</button>`
const primary=(a,t,id)=>btn(a,t,id,'primary')
const labels=()=>({in_progress:tr('En cours'),todo:tr('Disponibles'),paused:tr('En pause'),blocked:tr('Bloqués'),done:tr('Terminés')})
function ticketList(t,board,draft=false) {
  const blocked=board.blocked[t.id]
  const current=t.status==='in_progress'
  const done=t.status==='done'
  const status=blocked.length?'blocked':t.status
  const link=blocked.length?`<small>${tr('À terminer d’abord')} · ${blocked.map(esc).join(', ')}</small>`:''
  const action=draft?btn('edit',tr('Modifier les critères ou la consigne'),String(board.tickets.indexOf(t)),'link'):current?btn('ticket',tr('Ouvrir le ticket'),t.id,'link'):
    done?btn('reopen',tr('Rouvrir en pause'),t.id,'link'):
    blocked.length?'':btn('start',t.status==='paused'?tr('Reprendre'):tr('Démarrer'),t.id,'link')
  return `<details class="item ${status}" data-key="${esc(t.id)}" ${draft?'open':''}>
    <summary><span><span class="code">${esc(t.id)}</span> ${esc(t.title)}${link}</span></summary>
    <p>${esc(t.task)}</p>
    <ul>${t.criteria.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
    ${t.dependsOn.length?`<small>${tr('Prérequis')} · ${t.dependsOn.map(esc).join(', ')}</small>`:''}${action}${!draft && (done || t.status==='paused')?btn('archive',tr('Consulter les revues'),t.id,'link'):''}</details>`
}
function projectBody(b) {
  if(b.standalone) return `<h2>${tr('Revue sans ticket')}</h2>
    <p>${tr('Ouvre un fichier source enregistré, lance une revue et vérifie la demande avant de la partager.')}</p>
    <strong>${esc(state.active || tr('Aucun fichier ouvert'))}</strong>
    <p>${esc(tr(b.standalone))} ${tr('Création, import et suivi des tickets indisponibles. Aucune écriture dans .dalil.')}</p>`
  if(!b.project) return `<div class="welcome">${icon('compass')}<h1>${tr('Par où commencer ?')}</h1>
    <p>${tr('Décris ce que tu veux construire ou reprends une conversation avec ton mentor.')}</p></div>
    ${state.legacy?btn('legacy',tr('Récupérer mon ticket local'),'','link'):''}
    ${btn('plan',tr('Cadrer mon projet')+' '+icon('arrow'),'','choice')}
    ${btn('import',tr('Reprendre une conversation')+' '+icon('history'),'','choice')}
    ${btn('manual',tr('Créer un ticket moi-même'),'','choice')}
    <h2>${tr('Revue sans ticket')}</h2><p>${esc(state.active || tr('Ouvre un fichier ou choisis un diff Git.'))}</p>`
  const count=b.tickets.filter(t=>t.status==='done').length
  return `<h2>${esc(b.project.name)}</h2><p>${esc(b.project.description)}</p>
    <small>${b.project.stack.map(esc).join(' · ')}</small>
    ${b.project.learningGoals.length?`<small>${tr('À travailler')} · ${b.project.learningGoals.map(esc).join(', ')}</small>`:''}
    <progress max="${b.tickets.length}" value="${count}"></progress><small>${tr('Terminés')} · ${count}/${b.tickets.length}</small>
    ${Object.entries(labels()).map(([k,label])=>{
      const list=b.tickets.filter(t=>(b.blocked[t.id].length?'blocked':t.status)===k)
      return list.length?`<h2>${label} <span>${list.length}</span></h2>${list.map(t=>ticketList(t,b)).join('')}`:''
    }).join('')}
    ${btn('plan',tr('Proposer la suite')+' '+icon('arrow'),'','choice')}
    ${btn('manual',tr('Ajouter un ticket'),'','link')}
    ${btn('import',tr('Importer une conversation'),'','link')}`
}
function ticketBody(t) {
  const {checks,reviews,busy}=state
  if(!t) return `<h2>${tr('Aucun ticket actif')}</h2>`+btn('project',tr('Choisir dans le projet'),'','link')
  const last=state.changedSinceReview?null:reviews[0]
  const score=last?.checks.filter(c=>c==='ok').length || 0
  return `<section class="panel task">${t.objective?`<h2>${tr('Objectif')}</h2><p>${esc(t.objective)}</p>`:''}
    <h2>${tr('Consigne')}</h2><p>${esc(t.task)}</p></section>
    ${state.changedSinceReview?`<p class="fix">${tr('Code modifié depuis la revue. Enregistre et relance-la pour revérifier ces critères.')}</p>`:''}
    <h2>${tr('Critères d’acceptation')} <span>${score}/${t.criteria.length} ${tr('vérifiés')}</span></h2>
    <section class="panel criteria">${t.criteria.map((c,i)=>{
      const verdict=last?.checks[i] || 'unknown'
      return `<label><input type="checkbox" data-index="${i}" ${checks[i]?'checked':''} ${busy?'disabled':''}>
        <span>${esc(c).replace(/^([\d ]+) donne ([\d ]+)$/,`<span class="values">$1 → $2</span>`)}</span>
        <small class="${verdict}">${({ok:tr('✓ Vérifié'),fix:tr('À corriger'),unknown:tr('À vérifier')})[verdict]}</small></label>`
    }).join('')}</section>
    <small>${tr('Coche tes avancées. Seule la revue valide les critères.')}</small>
    <div class="extras">${btn('hint',icon('bulb')+' '+tr('Un indice ?'),'','link')}${btn('pause',tr('Mettre en pause'),t.id,'muted')}</div>
    ${dependents(t)}`
}
function dependents(t) {
  const list=state.board.tickets.filter(x=>x.dependsOn.includes(t.id))
  return list.length?`<h2>${tr('Étapes suivantes')}</h2>`+list.map(x=>`<p>${esc(x.id)} · ${esc(x.title)}</p>`).join(''):''
}
function previewBody(p) {
  return `<h2>${esc(p.label)}</h2>
    ${p.files.map(name=>`<div class="filename">${esc(name)}</div>`).join('')}
    ${p.excluded?`<small>${tr('Revue partielle')} · ${p.excluded} ${tr('éléments exclus ou tronqués.')}</small>`:''}
    <small>${tr('Taille de la demande')} · ${Array.from(p.prompt).length.toLocaleString(state.language)} ${tr('caractères')}</small>
    <p>${state.manualMode?tr('Vérifie ce qui sera copié dans ton presse-papiers. Tu choisis où envoyer la demande. Retire les données sensibles avant tout partage.'):tr('Vérifie le contenu avant envoi à')+' '+esc(displayName(state.agent))+'. '+tr('Le fournisseur peut le conserver et décompter du quota.')}</p>
    ${p.patches?`<details open><summary>${tr('Code à examiner')}</summary>
      ${Object.entries(p.patches).map(([name,text])=>`<div class="filename">${esc(name)}</div><pre>${esc(text)}</pre>`).join('')}</details>`:''}
    <details ${p.patches?'':'open'}><summary>${tr('Requête complète')}</summary><pre>${esc(p.prompt)}</pre></details>`
}
function proposalBody(p) {
  const item=p.tickets[editingDraft]
  if(item) return `<form id="editDraft"><h2>${esc(item.id)}</h2>
    <label>${tr('Titre')}<input dir="auto" name="title" value="${esc(item.title).replaceAll('"','&quot;')}" required maxlength="160"></label>
    <label>${tr('Consigne')}<textarea dir="auto" name="task" rows="5" maxlength="2000" required>${esc(item.task)}</textarea></label>
    <label>${tr('Critères · un par ligne')}<textarea dir="auto" name="criteria" rows="8" required>${esc(item.criteria.join('\n'))}</textarea></label></form>`

  return `<h2>${tr('Proposition')} · ${p.tickets.length} ${tr('ticket(s)')}</h2>
    <p>${esc(p.project.name)} · ${esc(p.project.description)}</p>
    <small>${[...p.project.stack,...p.project.learningGoals].map(esc).join(' · ')}</small>
    ${p.tickets.map(t=>ticketList(t,p,true)).join('')}
    <p>${tr('Après validation, le parcours est partagé dans .dalil/ et peut être inclus dans Git.')}</p>`
}
function manual(b) {
  const available=b.tickets.map(t=>`<label><input type="checkbox" name="dep" value="${esc(t.id)}">${esc(t.id+' · '+t.title)}</label>`).join('')
  return `<form id="manual"><h2>${tr('Nouveau ticket')}</h2>
    <label>${tr('Identifiant')}<input name="id" required maxlength="40" pattern="[A-Za-z][A-Za-z0-9_\\-]*" placeholder="PROJ-001"></label>
    <label>${tr('Titre')}<input dir="auto" name="title" maxlength="160" required></label>
    <label>${tr('Consigne')}<textarea dir="auto" name="task" maxlength="2000" rows="3" required></textarea></label>
    <label>${tr('Critères · un par ligne')}<textarea dir="auto" name="criteria" rows="5" required></textarea></label>
    ${available?`<details><summary>${tr('Prérequis')}</summary>${available}</details>`:''}</form>`
}
function reviewsBody(rows) {
  return rows.length?`<h2>${tr('Revue #')}${rows[0].number}</h2>${report(rows[0])}
    ${rows.slice(1).map(r=>`<details><summary>${icon('history')} ${tr('Revue #')}${r.number}</summary>${report(r)}</details>`).join('')}`:
    `<h2>${tr('Aucune revue')}</h2><p>${tr('Choisis un fichier ou un diff Git. Tu pourras vérifier le contenu avant l’envoi.')}</p>`
}
function planForm() {
  return `<form id="plan"><h2>${state.board.project?tr('Quelle est la prochaine étape ?'):tr('Que veux-tu construire ?')}</h2>
    <p>${tr('Ton mentor proposera des tickets courts avec des critères et des prérequis. Tu valideras le parcours avant de le créer.')}</p>
    <label>${tr('Objectif')}<textarea dir="auto" name="goal" placeholder="${tr('Qui utilisera ton projet et pour quoi faire ?')}" maxlength="2000" rows="5" required></textarea></label>
    <label>${tr('Technologies')}<input name="stack" placeholder="${tr('Rust, Python… ou à définir')}" maxlength="200"></label>
    <label>${tr('Ce que tu veux apprendre')}<textarea dir="auto" name="learning" placeholder="${tr('Tests, architecture, accessibilité…')}" maxlength="300" rows="2"></textarea></label>
    ${state.chat.length?`<label><input type="checkbox" name="chat">${tr('Inclure les derniers échanges du mentor')}</label>`:''}
    </form>`
}
function chatBody() {
  const hint=state.ticket?tr('Donne-moi un premier indice pour ce ticket.'):tr('Aide-moi à cadrer mon projet. Pose-moi une question à la fois.')
  const rows=state.chat.map(m=>`<section class="message ${m.role}">
    <strong>${m.role==='user'?tr('Toi'):esc(displayName(state.agent))}${m.model?' · '+modelName(m.model):''}</strong>
    <div>${esc(m.text).replace(/`([^`\n]+)`/g,`<code>$1</code>`).replace(/\*\*([^*\n]+)\*\*/g,`<b>$1</b>`)}</div>
    </section>`).join('')
  return `<div class="threads"><details><summary>${icon('history')} ${tr('Mes fils')} · ${state.threads?.length || 1}</summary>
    ${(state.threads||[]).map((text,i)=>`<button data-action="thread" data-index="${i}">${i===state.current?'✓ ':''}${esc(text)}</button>`).join('')}
    </details>${btn('newChat',tr('+ Nouveau'))}</div>
    <small>${tr('Avec')} ${esc(displayName(state.agent))} · ${tr('Ce fil reste en mémoire pendant la session. Le client peut en conserver une copie.')}</small>
    <details><summary>${tr('Contexte transmis')}</summary><p>${tr('Projet, ticket, dernier retour et jusqu’à huit messages récents. Aucun fichier ajouté automatiquement.')}</p>
    ${btn('clear',tr('Effacer ce fil local'),'','link')}</details>
    ${rows || `<div class="welcome">${icon('compass')}<h2>${tr('Comment puis-je t’aider ?')}</h2></div>
      ${btn('prefill',esc(hint),hint,'choice')}
      ${state.reviews.length?btn('prefill',tr('Comprendre la dernière revue'),tr('Explique-moi le dernier retour avec un exemple différent.'),'choice'):''}`}
    ${rows && !state.board.standalone?btn('fromChat',tr('Proposer des tickets')+' '+icon('arrow'),'','link'):''}`
}
const displayName=agent=>agent==='Claude'?'Claude Code':['Claude Desktop','Copier-coller'].includes(agent)?tr('Copier-coller'):agent
function chooseBody({options,welcome}) {
  const available=options.filter(o=>!o.notice)
  const selected=available.find(o=>o.label===state.agent)?.label || 'Copier-coller'
  const symbols={Codex:'terminal','Claude Code':'terminal','Copier-coller':'copy',Hermes:'compass'}
  return `${welcome?`<section class="welcome panel">${icon('compass')}<h1>${tr('Bienvenue sur Dalil')}</h1>
    <p>${tr('Apprends à développer en travaillant sur ton propre projet.')}</p></section>`:''}
    ${languagePicker()}<h2>${tr('Choisis ton mentor IA')}</h2>
    <form id="chooser">${options.map(o=>`<label class="panel option">
      ${icon(symbols[o.label])}<span><b>${displayName(o.label)}</b>
      <small>${esc(tr(o.description))}</small></span>
      <input type="radio" name="mentor" value="${esc(o.label)}" ${selected===o.label?'checked':''} ${o.notice?'disabled':''}></label>`).join('')}</form>
    <small>${tr('Les connexions agentiques utilisent les clients locaux. En mode copier-coller, tu envoies la demande et colles la réponse ici.')}</small>
    ${btn('agent',tr('Actualiser les connexions'),'','link')}`
}
function pasteBody(h) {
  return `<section class="panel task"><strong>${icon('check')} ${tr('Demande copiée')}</strong>
    <p>${esc(h.label)}${state.ticket?' · '+esc(state.ticket.id):''}</p></section>
    <h2>${tr('1. Dans l’IA de ton choix')}</h2>
    <p>${tr('Colle la demande dans une conversation et envoie-la.')}</p>
    ${btn('copy',tr('Recopier la demande')+' '+icon('copy'),h.id,'choice')}
    <h2>${tr('2. De retour ici')}</h2>
    <form id="reply"><label>${h.kind==='chat'?tr('Colle le texte de la réponse'):tr('Colle le bloc JSON')}
      <textarea dir="auto" name="reply" rows="7" maxlength="100000" required spellcheck="false" placeholder="${tr('Réponse…')}"></textarea></label></form>
    <small>${tr('La réponse sera vérifiée localement. Tu peux aussi utiliser Ctrl ou ⌘ + Entrée.')}</small>`
}
function menu() {
  return `<header>${icon('folder')}<b>${esc(state.project)}</b>
    <button class="agent" data-action="agent" title="${tr('Changer de mentor')}">${state.manualMode?icon("copy"):""}${esc(displayName(state.agent))} ${icon("down")}</button>
    <details id="menu"><summary aria-label="${tr('Options')}">•••</summary><section>
      ${languagePicker()}
      ${btn('refresh',tr('Actualiser le parcours'))}${state.board.standalone?'':btn('manual',tr('Créer un ticket'))+btn('import',tr('Importer un fil'))}
      ${state.manualMode?'':modelButton()}
      ${state.board.standalone?'':btn('persist',state.saveLocally?tr('✓ Historique local activé'):tr('Conserver mes revues ici'))}
      ${state.board.standalone?'':`<small>${tr('Sur cet ordinateur, par ticket · 20 revues maximum')}</small>`}
    </section></details></header>`
}
let drafts={},previousScreen
function stash() {
  const form=app.querySelector('form')
  if(form && form.id!=='chooser'){
    drafts[form.getAttribute('id')]=[...form.elements].map(el=>el.type==='checkbox'?el.checked:el.value)
  }
}
function render() {
  if(!state) return
  document.documentElement.lang=state.language
  document.documentElement.dir=state.language==='ar'?'rtl':'ltr'
  const {ticket:t,checks,reviews,busy,project,preview,status,error,proposal,board,finish}=state
  const choosing=!busy && state.chooser
  const screen=choosing?'chooser':state.handoff?'reply':preview?'preview':state.archived?'archive':proposal?'proposal':tab
  const same=previousScreen===screen
  const focused=document.activeElement
  const selectedMentor=app.querySelector('#chooser :checked')?.value
  const index=focused?.dataset?.index
  const name=focused?.name
  const caret=focused?.selectionStart
  const before=app.querySelector('main')?.scrollTop || 0
  const expanded=[...app.querySelectorAll('main details[open]')].map(e=>e.dataset.key||e.querySelector('summary')?.textContent)
  previousScreen=screen
  if(!project || !board) {
    app.innerHTML=`<main>${languagePicker()}<h2>${project?tr('Parcours indisponible'):tr('Ouvre un projet')}</h2><p>${esc(error || tr('Ouvre un seul dossier local de confiance pour commencer.'))}</p>
      ${project?primary('refresh',tr('Réessayer')):primary('open',tr('Ouvrir un dossier'))}</main>`
    return
  }
  let body='',footer='',intro='',nav=''
  if(choosing) {
    body=chooseBody(choosing)
    footer=primary('submit',tr('Continuer')+' '+icon('arrow'))+btn('dismiss',choosing.welcome?tr('Choisir plus tard'):tr('Retour'))
  } else if(state.handoff) {
    body=pasteBody(state.handoff)
    footer=primary('submit',({plan:tr('Vérifier les tickets'),review:tr('Importer la revue'),chat:tr('Ajouter au fil')})[state.handoff.kind])+btn('cancel',tr('Annuler'))
  } else if(preview) {
    body=previewBody(preview)
    footer=primary('send',state.manualMode?icon('copy')+' '+tr('Copier la demande'):tr('Envoyer à')+' '+esc(displayName(state.agent)))+btn('cancel',tr('Annuler'))
  } else if(state.archived) {
    body=`<h2>`+esc(state.archived.ticket.id+' · '+state.archived.ticket.title)+`</h2>`+reviewsBody(state.archived.reviews)
    footer=primary('back',tr('Retour au parcours'))
  } else if(proposal) {
    body=proposalBody(proposal)
    const first=proposal.tickets.find(x=>!proposal.blocked[x.id].length)
    const start=first && !board.active
    footer=editingDraft!==undefined?primary('submit',tr('Vérifier les modifications'))+btn('backDraft',tr('Retour')):(start?primary('accept',tr('Valider et démarrer')+' '+esc(first.id),first.id)+btn('accept',tr('Ajouter sans démarrer')):primary('accept',tr('Ajouter au parcours')))+btn('discard',tr('Annuler'))
  } else if(['manual','plan'].includes(tab)){
    body=tab==='plan'?planForm():manual(board)
    footer=primary('submit',tab==='plan'?tr('Préparer le parcours'):tr('Vérifier le ticket'))+btn('project',tr('Retour au projet'))
  } else {
    if(t && tab!=='project') {
      const needsFix=reviews[0]?.checks.includes('fix') || reviews[0]?.findings.some(f=>f.blocking!==false)
      const label=state.changedSinceReview?tr('À revérifier'):finish?tr('Prêt à terminer'):needsFix?tr('À corriger'):tr('En cours')
      intro=`<div class="identity"><div class="row"><strong>${esc(t.id)}</strong>
        <span class="badge ${label===tr('À corriger')?'issue':label===tr('À revérifier')?'advice':''}">${label}</span></div><h1>${esc(t.title)}</h1></div>`
    }
    nav=`<nav>`+[['project',tr('Projet')],['ticket',tr('Ticket')],['reviews',tr('Revues')],['chat',tr('Mentor')]].filter(([k])=>k!=='ticket'||!board.standalone).map(([k,label])=>
      `<button data-action="${k}" aria-pressed="${tab===k}">${label}${k==='reviews'&&reviews.length?`<span>${reviews.length}</span>`:''}</button>`).join('')+`</nav>`
    if(tab==='project') body=projectBody(board)
    if(tab==='ticket') body=ticketBody(t)
    if(tab==='reviews') body=(state.changedSinceReview?`<p class="fix">${tr('Le code a changé depuis cette revue.')}</p>`:'')+reviewsBody(reviews)
    if(tab==='chat') {
      body=chatBody()
      footer=`<form id="chat"><textarea dir="auto" name="message" rows="3" maxlength="4000" placeholder="${tr('Pose une question…')}" aria-label="${tr('Message au mentor')}" required></textarea></form>`+primary('submit',state.manualMode?tr('Préparer la demande'):tr('Envoyer à')+' '+esc(displayName(state.agent)))
    } else if(tab==='project' && t) footer=primary('ticket',tr('Reprendre')+' '+esc(t.id)+' '+icon('arrow'))
    else if(finish) footer=primary('finish',tr('Terminer le ticket'),t.id)+btn('review',tr('Relancer une revue'))
    else footer=primary('review',icon('review')+(reviews.length && t?tr('Faire revoir ma correction'):tr('Lancer une revue')))
  }
  if(busy && !preview && !state.handoff) footer=`<div role="status">${esc(status)}</div>`+btn('cancel',tr('Annuler'))
  if(!state.manualMode && (preview || (!busy && !choosing && !proposal && !state.archived && !state.handoff)))
    footer=modelButton(!!preview)+footer
  app.innerHTML=((choosing || state.handoff || proposal || state.archived || preview)?`<header>`+icon('folder')+`<b>`+esc(project)+`</b><span>`+esc(choosing?'Dalil':displayName(state.agent))+`</span></header>`:menu())+intro+nav+`<main>`+body+`</main><footer>`+
    (error?`<p class="fix" role="alert">${esc(error)}</p>`:'')+footer+`</footer>`
  const main=app.querySelector('main')
  const form=app.querySelector('form')
  if(choosing && same && choosing.options.some(o=>o.label===selectedMentor && !o.notice))
    form.elements.mentor.value=selectedMentor
  if(form && drafts[form.getAttribute('id')]) [...form.elements].forEach((el,i)=>{
    const val=drafts[form.getAttribute('id')][i]
    if(val!==undefined) el.type==='checkbox'?el.checked=val:el.value=val
  })
  if(same){
    for(const d of main.querySelectorAll('details')) if(expanded.includes(d.dataset.key||d.querySelector('summary')?.textContent)) d.open=true
    main.scrollTop=before
    const input=name?form?.elements.namedItem(name):index!==undefined?app.querySelector('[data-index="'+index+'"]'):null
    if(input?.focus){input.focus({preventScroll:true});if(caret!=null) input.setSelectionRange?.(caret,caret)}
  }
  if(screen==='chat' && (!same || state.tab==='chat' || busy)) main.scrollTop=main.scrollHeight
  if(busy && !state.handoff) app.querySelectorAll('button:not([data-action=send]):not([data-action=model]):not([data-action=cancel]),textarea,input').forEach(el=>el.disabled=true)
}
window.addEventListener('message',({data})=>{
  stash()
  if(!data.handoff || data.handoff.id!==state?.handoff?.id) delete drafts.reply
  if(data.tab) tab=data.tab
  if(!data.proposal || state?.proposal && state.busy && !data.busy && !data.error) {
    editingDraft=undefined
    delete drafts.editDraft
  }
  if(!state && !data.tab) tab=data.ticket?'ticket':'project'
  if(data.tab==='chat' || data.current!==state?.current) delete drafts.chat
  if(state?.proposal && !data.proposal && state.board?.revision!==data.board?.revision) drafts={}
  if(state && (state.agent!==data.agent || state.ticket?.id!==data.ticket?.id)) delete drafts.chat
  state=data
  render()
})
function submit() {
  const form=app.querySelector('form')
  if(!form || !form.reportValidity()) return
  if(state.handoff) return api.postMessage({action:'reply',id:state.handoff.id,text:form.elements.reply.value})
  if(state.busy) return
  if(form.id==='chooser') return api.postMessage({action:'selectAgent',id:form.elements.mentor.value})
  stash()
  const data=new FormData(form)
  const values=Object.fromEntries(data)
  if(form.getAttribute('id')==='editDraft') api.postMessage({action:'editDraft',index:editingDraft,title:values.title.trim(),task:values.task.trim(),criteria:values.criteria.split('\n').map(s=>s.trim()).filter(Boolean)})
  if(form.getAttribute('id')==='chat') api.postMessage({action:'chat',text:values.message})
  if(form.getAttribute('id')==='manual') api.postMessage({action:'manual',ticket:{id:values.id.trim(),title:values.title.trim(),
    task:values.task.trim(),criteria:values.criteria.split('\n').map(s=>s.trim()).filter(Boolean),dependsOn:data.getAll('dep')}})
  if(form.getAttribute('id')==='plan') api.postMessage({action:'plan',...values})
}
function closeMenu() {
  const menu=app.querySelector('#menu')
  if(menu) menu.open=false
}
app.onclick=e=>{
  const button=e.target.closest('button')
  if(!e.target.closest('summary,.language')) closeMenu()
  if(!button) return
  const {action,index,number,id}=button.dataset
  if(action==='edit' || action==='backDraft'){
    delete drafts.editDraft
    editingDraft=action==='edit'?Number(id):undefined
    render()
    if(editingDraft!==undefined)app.querySelector('input').focus()
    return
  }
  if(action==='hint'){
    tab='chat'
    if(!drafts.chat?.[0]) drafts.chat=[tr('Donne-moi un indice pour mon ticket, sans me donner la solution.')]
    render()
    app.querySelector('textarea').focus()
    return
  }
  if(action==='submit') return submit()
  if(action==='prefill') {
    const field=app.querySelector('textarea')
    field.value=id
    field.focus()
    return
  }
  if(action==='fromChat') return api.postMessage({action:'plan',chat:true,goal:tr('Découper le besoin discuté dans ce fil.')})
  if(['ticket','reviews','project','manual','plan','chat'].includes(action)){
    stash()
    tab=action
    state.tab=null
    render()
  } else api.postMessage({action,id:id||undefined,index:Number(index),number:Number(number)})
}
app.onsubmit=e=>{e.preventDefault();submit()}
app.onchange=e=>{
  if(e.target.id==='language') api.postMessage({action:'language',id:e.target.value})
  if(e.target.dataset.index!==undefined) post('toggle',Number(e.target.dataset.index))
}
document.onkeydown=e=>{
  if(e.key==='Escape') closeMenu()
  if(e.key==='Enter' && (e.metaKey||e.ctrlKey) && e.target.tagName==='TEXTAREA'){e.preventDefault();submit()}
}
post('ready')
