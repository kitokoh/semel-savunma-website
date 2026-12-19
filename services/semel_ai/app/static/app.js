"use strict";
const $=s=>document.querySelector(s), html=(v)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let me=null,w=null,tab="overview",cached={},renderId=0;
const labels={overview:"Vue d’ensemble",contacts:"Contacts",research:"Recherche d’organisations",campaigns:"Campagnes",messages:"Messages",replies:"Réponses et livraisons",analytics:"Performance des campagnes",settings:"Paramètres",integrations:"Intégrations",audit:"Journal d’activité"};
const statuses={draft:"Brouillon",queued:"Planifié",simulated:"Simulé",sent:"Accepté SMTP",sending:"En cours",uncertain:"Incertain",rejected:"Refus SMTP",bounced:"Non-livraison",cancelled:"Annulé",active:"Active",paused:"Suspendue"};
const replyLabels={unreviewed:"À qualifier",interested:"Intéressé",not_interested:"Non intéressé",neutral:"Neutre",optout:"Désinscription"};
const deliveryLabels={failed:"Échec permanent",delayed:"Retard signalé",delivered:"Avis de livraison",rejected:"Refus SMTP"};
const h=(v)=>html(v), pill=v=>'<span class="pill">'+h(statuses[v]||v)+'</span>';
const date=v=>v?new Date(v).toLocaleString("fr-FR"):"—", mgr=()=>me.workspaces.find(x=>x.id===w)?.role==="manager", edit=()=>["editor","manager"].includes(me.workspaces.find(x=>x.id===w)?.role);
function notice(t,error=false){const n=$("#notice");n.textContent=t;n.hidden=!t;n.className=error?"error":"";}
async function api(path,method="GET",data){
 const res=await fetch("/api"+path,{method,headers:{"Content-Type":"application/json",...(me?.csrf?{"X-CSRF-Token":me.csrf}:{})},...(data===undefined?{}:{body:JSON.stringify(data)})});
 const j=await res.json().catch(()=>({detail:"Réponse serveur invalide."}));
 if(!res.ok){if(res.status===401&&path!=="/login"){me=null;$("#app").hidden=true;$("#login").hidden=false;}throw Error(typeof j.detail==="string"?j.detail:"Données invalides.");}return j;
}
const ws=(path,method,data)=>api("/w/"+w+path,method,data);
const btn=(label,action,id="",extra="")=>'<button data-action="'+h(action)+'" data-id="'+h(id)+'" class="'+extra+'">'+h(label)+'</button>';
const table=(heads,rows)=>rows.length?'<div class="table-wrap"><table><thead><tr>'+heads.map(x=>'<th>'+h(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>':'<div class="empty">Aucune donnée pour le moment.</div>';
const input=(name,label,value="",type="text",required=true)=>'<label>'+h(label)+'<input name="'+h(name)+'" type="'+type+'" value="'+h(value)+'" '+(required?"required":"")+'></label>';
const area=(name,label,value="",required=true)=>'<label class="span2">'+h(label)+'<textarea name="'+name+'" '+(required?"required":"")+'>'+h(value)+'</textarea></label>';
const select=(name,label,options)=>'<label>'+h(label)+'<select name="'+name+'" required>'+options.map(([v,t])=>'<option value="'+h(v)+'">'+h(t)+'</option>').join("")+'</select></label>';
function dialog(title,body,submit){
 $("#dialog-title").textContent=title;$("#dialog-body").innerHTML=body;
 if(!$("#dialog").open)$("#dialog").showModal();
 const form=$("#dialog-body form");
 if(form&&submit)form.addEventListener("submit",async e=>{e.preventDefault();const b=form.querySelector('[type="submit"]');if(b)b.disabled=true;try{await submit(Object.fromEntries(new FormData(form)),form);$("#dialog").close();notice("Modification enregistrée.");await render();}catch(err){let el=form.querySelector(".error");if(!el){el=document.createElement("p");el.className="error";form.append(el);}el.textContent=err.message;}finally{if(b)b.disabled=false;}});
}
const form=(inner,label="Enregistrer")=>'<form><div class="form-grid">'+inner+'</div><div class="form-actions"><button type="submit" class="primary">'+h(label)+'</button></div></form>';
async function start(){
 me=await api("/me");$("#login").hidden=true;$("#app").hidden=false;$("#account").textContent=me.email;$("#account-mfa").textContent=me.mfa_enabled?"Gérer la MFA":"Activer la MFA";$("#new-workspace").hidden=!me.superadmin;
 $("#mode").textContent=me.mode==="live"?"Envoi réel":"Mode simulation";$("#mode").className="mode "+me.mode;
 if(!me.workspaces.some(x=>x.id===w))w=me.workspaces[0]?.id;
 $("#workspace").innerHTML=me.workspaces.map(x=>'<option value="'+x.id+'" '+(x.id===w?"selected":"")+'>'+h(x.name)+'</option>').join("");
 await render();
}
$("#login-form").addEventListener("submit",async e=>{e.preventDefault();const b=e.target.querySelector("button");b.disabled=true;try{await api("/login","POST",Object.fromEntries(new FormData(e.target)));e.target.reset();$("#login-error").textContent="";await start();}catch(err){$("#login-error").textContent=err.message;}finally{b.disabled=false;}});
$("#account-password").onclick=()=>dialog("Modifier le mot de passe",form(input("current_password","Mot de passe actuel","","password")+input("new_password","Nouveau mot de passe (12 caractères minimum)","","password")+(me.mfa_enabled?input("mfa_code","Code MFA ou récupération"):""),"Modifier et déconnecter"),async d=>{await api("/account/password","POST",d);location.reload();});
$("#account-mfa").onclick=()=>{
 if(me.mfa_enabled){
  dialog("Double authentification activée",form('<p class="hint span2">La désactivation exige ton mot de passe et un nouveau code ou code de récupération. Tes sessions et validations planifiées seront révoquées.</p>'+input("current_password","Mot de passe actuel","","password")+input("mfa_code","Code MFA ou récupération"),"Désactiver et déconnecter"),async d=>{await api("/account/mfa/disable","POST",d);location.reload();});return;
 }
 if(!me.mfa_available){notice("L’administrateur doit configurer MFA_KEY sur le serveur avant activation.",true);return;}
 dialog("Activer la double authentification",form(input("current_password","Mot de passe actuel","","password"),"Continuer"),async d=>{
  const setup=await api("/account/mfa/setup","POST",d);
  setTimeout(()=>dialog("Inscrire l’authentificateur",form('<div class="span2"><p>Dans ton application d’authentification, ajoute manuellement un compte basé sur le temps (TOTP, six chiffres, 30 secondes).</p><p><strong>'+h(setup.issuer)+'</strong> — '+h(setup.account)+'</p><pre>'+h(setup.secret)+'</pre><p class="hint">Clé valable pour l’inscription pendant dix minutes. Ne la partage pas.</p></div>'+input("code","Code affiché par ton application"),"Activer"),async data=>{
   const r=await api("/account/mfa/confirm","POST",data);
   setTimeout(()=>dialog("Codes de récupération — à conserver",'<p>Conserve ces codes dans un endroit sûr. Ils ne seront plus affichés. Chaque code est utilisable une seule fois. Reconnecte-toi après avoir fermé cette fenêtre.</p><pre>'+h(r.recovery_codes.join("\n"))+'</pre>'),120);
  }),120);
 });
};
$("#logout").onclick=async()=>{try{await api("/logout","POST");}finally{me=null;w=null;$("#app").hidden=true;$("#login").hidden=false;}};
$("#workspace").onchange=()=>{w=Number($("#workspace").value);notice("");render();};
$("#nav").onclick=e=>{const b=e.target.closest("[data-tab]");if(!b)return;tab=b.dataset.tab;notice("");render();};
$("#close-dialog").onclick=()=>$("#dialog").close();
$("#new-workspace").onclick=()=>dialog("Nouvel espace",form(input("name","Nom")+area("description","Description","",false),"Créer"),async d=>{const result=await api("/workspaces","POST",d);w=result.id;await start();});
async function render(){
 const id=++renderId;cached={};$("#heading").textContent=labels[tab];$("#workspace-name").textContent=me?.workspaces.find(x=>x.id===w)?.name||"";
 document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("selected",b.dataset.tab===tab));
 const content=$("#content");if(!w){content.innerHTML='<div class="empty">Crée un espace de travail pour commencer.</div>';return;}
 content.innerHTML='<div class="empty">Chargement…</div>';
 try{
 let out="";
 if(tab==="overview"){
   const d=await ws("/overview");const state=await ws("/worker-status"); const n=d.messages.reduce((s,x)=>s+x.count,0);
   const metrics=[["Contacts",d.contacts],["Campagnes",d.campaigns],["Messages",n],["Réponses",d.replies],["Exclusions",d.suppressed]];
   out='<div class="grid">'+metrics.map(([l,v])=>'<div class="card"><small>'+h(l)+'</small><div class="metric">'+v+'</div></div>').join("")+'</div><div class="panel"><h2>État des messages</h2><div class="status-list">'+(d.messages.length?d.messages.map(x=>'<div class="status-row">'+h(statuses[x.status]||x.status)+'<progress max="'+n+'" value="'+x.count+'"></progress><b>'+x.count+'</b></div>').join(""):'<p>Aucun message rédigé.</p>')+'</div></div><div class="panel"><h2>Commencer une campagne</h2><p class="hint">Configure l’identité d’envoi, ajoute et vérifie les contacts, puis rédige et valide les messages.</p><div class="actions">'+btn("Paramètres","goto","settings")+btn("Contacts","goto","contacts")+btn("Campagnes","goto","campaigns","primary")+'</div></div>';
   out+='<div class="panel"><h2>État du traitement</h2><p>'+h(state.note)+'</p><small>Dernier passage : '+h(date(state.updated))+'</small></div>';
 }else if(tab==="contacts"){
   const r=await ws("/contacts");cached.contacts=r;
   out='<div class="toolbar"><p>'+r.length+' contact(s)</p><div class="actions">'+(edit()?btn("Importer CSV","import")+btn("Ajouter un contact","contact","","primary"):"")+'</div></div>'+table(["Contact","Organisation","Source","Statut","Actions"],r.map(c=>[h(c.name||"—")+'<br><small>'+h(c.email)+'</small>',h(c.organization),h(c.source||"—"),pill(c.suppressed?"Exclu":c.delivery_hold?"Livraison retardée":c.verified?"Vérifié":"À vérifier"),'<div class="actions">'+(mgr()&&!c.suppressed?(!c.verified?btn("Vérifier","verify",c.id):"")+btn("Exclure","suppress",c.id,"danger"):"")+'</div>']));
 }else if(tab==="research"){
   const results=await ws("/prospects"),plans=await ws("/research-plans");cached.prospects=results;cached.plans=plans;
   out='<div class="panel"><h2>Rechercher des organisations</h2><p class="hint">Les résultats restent en attente de vérification. Une adresse professionnelle doit être sourcée ; aucun résultat ne devient automatiquement un contact validé.</p>'+(edit()?'<form id="research-form">'+input("query","Critères de recherche (secteur, ville, type d’organisation)")+'<button class="primary" type="submit">Rechercher</button></form>':"")+'</div><div class="panel"><div class="toolbar"><h2>Recherches récurrentes</h2>'+(mgr()?btn("Nouvelle recherche récurrente","research-plan","","primary"):"")+'</div>'+table(["Recherche","Intervalle","Prochain passage","État","Actions"],plans.map(p=>[h(p.name)+'<br><small>'+h(p.query)+'</small>',h(p.interval_hours)+" h",h(date(p.next_run)),pill(p.active?"Active":"Suspendue")+(p.last_error?'<br><small>'+h(p.last_error)+'</small>':""),mgr()?btn(p.active?"Suspendre":"Reprendre","research-toggle",p.id):""]))+'</div><div class="panel"><h2>Organisations trouvées</h2>'+table(["Organisation / source","Contexte","État","Actions"],results.map(p=>['<a href="'+h(p.url)+'" target="_blank" rel="noopener noreferrer">'+h(p.title||p.url)+'</a><br><small>'+h(p.url)+'</small>',h(p.excerpt),pill(({new:"À examiner",converted:"Contact associé",archived:"Archivé"})[p.status]||p.status),edit()&&p.status==="new"?'<div class="actions">'+btn("Associer un contact","prospect-convert",p.id)+btn("Archiver","prospect-archive",p.id)+'</div>':""]))+'</div>';
 }else if(tab==="campaigns"){
   const r=await ws("/campaigns");cached.campaigns=r;
   out='<div class="toolbar"><p>'+r.length+' campagne(s)</p>'+(edit()?btn("Nouvelle campagne","campaign","","primary"):"")+'</div>'+table(["Campagne","Objectif","Messages","Statut","Actions"],r.map(c=>[h(c.name),h(c.objective),c.message_count,pill(c.status)+'<br><small>'+(c.auto_followup?"Relance proposée automatiquement":"Relance manuelle")+'</small>','<div class="actions">'+(edit()?btn("Rédiger","draft",c.id)+btn("Lot IA","batch",c.id):"")+(mgr()?btn(c.status==="active"?"Suspendre":"Reprendre","campaign-status",c.id)+btn(c.auto_followup?"Désactiver relances IA":"Activer relances IA","followup-auto",c.id):"")+'</div>']));
 }else if(tab==="messages"){
   const r=await ws("/messages");const jobs=await ws("/draft-jobs");cached.messages=r;cached.jobs=jobs;
   out='<div class="toolbar"><p>'+r.length+' message(s)</p>'+(edit()?btn("Nouveau brouillon","draft","","primary")+btn("Lot IA","batch")+(mgr()&&r.some(m=>m.status==="draft")?btn("Valider un lot","approve-batch"):""):"")+'</div>'+table(["Destinataire","Campagne / Objet","Statut","Date prévue","Actions"],r.map(m=>[h(m.email),h(m.campaign_name)+'<br><strong>'+h(m.subject)+'</strong>',pill(m.status)+(m.error?'<br><small>'+h(m.error)+'</small>':""),h(date(m.scheduled)),'<div class="actions">'+btn("Voir","view",m.id)+(edit()&&m.status==="draft"?btn("Modifier","edit",m.id):"")+(mgr()&&m.status==="draft"?btn("Valider","approve",m.id,"primary"):"")+(mgr()&&["draft","queued","simulated"].includes(m.status)?btn("Annuler","cancel",m.id):"")+(mgr()&&m.status==="simulated"?btn("Revenir au brouillon","reset",m.id):"")+(edit()&&m.status==="sent"&&!m.parent_id?btn("Relancer","followup",m.id):"")+(mgr()&&["uncertain","sending"].includes(m.status)?btn("Résoudre","reconcile",m.id,"danger"):"")+(mgr()?btn("Évaluer","feedback",m.id):"")+'</div>']));
   if(jobs.length)out+='<div class="panel"><div class="toolbar"><h2>Génération par lot</h2>'+btn("Actualiser","goto","messages")+'</div>'+table(["Campagne","Contact","Type","Statut","Information","Actions"],jobs.map(j=>[h(j.campaign_name),h(j.email),j.parent_id?"Relance":"Initial",h(({pending:"En attente",generating:"Génération",done:"Brouillon créé",failed:"Échec",cancelled:"Annulé"})[j.status]||j.status),h(j.error||""),mgr()&&["pending","generating"].includes(j.status)?btn("Annuler","job-cancel",j.id):""]))+'</div>';
 }else if(tab==="replies"){
   const r=await ws("/replies"),events=await ws("/delivery-events");cached.replies=r;
   out='<div class="panel"><h2>Réponses reçues</h2>'+table(["De","Objet","Extrait","Reçue","Qualification","Action"],r.map(x=>[h(x.email),h(x.subject),h(x.excerpt),h(date(x.received)),pill(replyLabels[x.category]||x.category)+(x.review_note?'<br><small>'+h(x.review_note)+'</small>':""),mgr()?btn("Qualifier","reply-review",x.id):""]))+'</div><div class="panel"><h2>Notifications de livraison</h2><p class="hint">Les avis corrélés sont enregistrés. Un avis de livraison n’indique pas que le message a été lu.</p>'+table(["Date","Destinataire","Campagne","Événement","Code"],events.map(e=>[h(date(e.received)),h(e.email),h(e.campaign_name),pill(deliveryLabels[e.kind]||e.kind),h(e.status_code)]))+'</div>';
 }else if(tab==="analytics"){
   const r=await ws("/analytics");
   const total=k=>r.reduce((n,p)=>n+p[k],0);
   const metrics=[["Tentatives",total("attempts")],["Acceptés SMTP",total("smtp_accepted")],["Refus SMTP",total("refused")],["Avis d’échec permanent",total("bounced")],["Réponses reçues",total("replies")]];
   out='<div class="grid">'+metrics.map(([l,v])=>'<div class="card"><small>'+h(l)+'</small><div class="metric">'+v+'</div></div>').join("")+'</div><div class="panel"><h2>Résultats par campagne</h2><p class="hint">Le taux de réponse compare les contacts ayant une réponse corrélée aux contacts dont un message a été accepté SMTP. Il ne mesure ni la lecture ni la délivrabilité réelle.</p>'+table(["Campagne","Acceptés SMTP","Contacts répondants / acceptés","Refus / rebonds","Intérêt","Désinscriptions","Évaluations + / −"],r.map(p=>[h(p.name),p.smtp_accepted,p.replied_accepted_contacts+" / "+p.accepted_contacts+(p.accepted_contacts?' ('+(100*p.replied_accepted_contacts/p.accepted_contacts).toFixed(1)+" %)":" —"),p.refused+" / "+p.bounced,p.interested,p.optout,p.positive_feedback+" / "+p.negative_feedback]))+'</div>';
   if(mgr()){const f=await ws("/feedback");out+='<div class="panel"><h2>Historique des évaluations IA</h2><p class="hint">Les notes validées par les responsables servent de contexte aux futurs brouillons, avec priorité aux notes de la même campagne.</p>'+table(["Date","Campagne","Note","Observation"],f.map(x=>[h(date(x.created)),h(x.campaign_name),x.rating===1?"Positive":"À améliorer",h(x.note)]))+'</div>';}
 }else if(tab==="settings"){
   const d=await ws("/settings");cached.settings=d;
   out='<div class="panel"><h2>Identité et consignes</h2><p class="hint">Messagerie : '+(d.mailbox_configured?"configurée":"non configurée")+' · IA : '+h(d.ai_provider)+' · Recherche : '+(d.search_configured?"configurée":"non configurée")+'</p>'+(mgr()?'<form id="settings-form"><div class="form-grid">'+input("name","Nom de l’espace",d.name)+input("language","Langue (fr, en, tr…)",d.language)+area("description","Description du produit",d.description,false)+input("sender_name","Nom expéditeur",d.sender_name)+input("sender_email","Adresse d’envoi",d.sender_email,"email")+area("signature","Signature",d.signature)+area("preferences","Style et consignes propres à l’espace",d.preferences,false)+'</div><button type="submit" class="primary">Enregistrer</button></form>':'<p>'+h(d.description)+'</p>')+'</div>';
   if(mgr()){
    out+='<div class="panel"><div class="toolbar"><div><h2>Transmissions de cet espace</h2><p>'+h(d.dispatch_paused?"Suspendues":"Autorisées selon le mode serveur")+'</p></div>'+btn(d.dispatch_paused?"Reprendre":"Suspendre les transmissions","dispatch-toggle","","danger")+'</div><p class="hint">La suspension retire les validations en attente. Les brouillons restent modifiables et un envoi déjà en cours ne peut pas être rappelé.</p></div>';
    const m=await ws("/members"),s=await ws("/suppression");cached.members=m;out+='<div class="panel"><div class="toolbar"><h2>Membres</h2>'+(me.superadmin?btn("Ajouter un membre","member"):"")+'</div>'+table(["E-mail","Rôle","État","Actions"],m.map(x=>[h(x.email),h(x.role),x.disabled?"Désactivé":"Actif",me.superadmin&&!x.superadmin?'<div class="actions">'+btn("Retirer de cet espace","member-remove",x.id)+btn(x.disabled?"Réactiver compte":"Désactiver compte","member-disable",x.id,"danger")+'</div>':""]))+'</div><div class="panel"><div class="toolbar"><h2>Liste d’exclusion</h2>'+btn("Ajouter une exclusion","manual-suppress")+'</div>'+table(["Adresse","Motif","Date"],s.map(x=>[h(x.email),h(x.reason),h(date(x.created))]))+'</div>';
   }
 }else if(tab==="integrations"){
   if(!mgr())out='<div class="empty">Réservé aux responsables.</div>';
   else{const r=await ws("/keys");out='<div class="panel"><div class="toolbar"><h2>Clés API</h2>'+btn("Créer une clé","key","","primary")+'</div><p class="hint">Intègre tes produits via une clé limitée à cet espace. Lecture et brouillons uniquement ; validation humaine obligatoire.</p>'+table(["Nom","Portée","Expiration","État","Actions"],r.map(x=>[h(x.name),h(x.scope==="read"?"Lecture":"Préparation"),x.expires?h(date(x.expires)):"Sans expiration (historique)",x.revoked?"Révoquée":x.expired?"Expirée":"Active",x.revoked?"":btn("Révoquer","revoke",x.id,"danger")]))+'</div>';}
 }else if(tab==="audit"){
   if(!mgr())out='<div class="empty">Réservé aux responsables.</div>';
   else{const r=await ws("/audit");out=table(["Date","Acteur","Événement","Détail"],r.map(x=>[h(date(x.created)),h(x.actor),h(x.event),h(x.detail)]));}
 }
 if(id!==renderId)return;content.innerHTML=out;
 if($("#research-form"))$("#research-form").onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector("button");b.disabled=true;try{const r=await ws("/research","POST",Object.fromEntries(new FormData(e.target)));notice(r.length+" résultat(s) trouvé(s).");await render();}catch(err){notice(err.message,true);}finally{b.disabled=false;}};
 if($("#settings-form"))$("#settings-form").onsubmit=async e=>{e.preventDefault();try{await ws("/settings","PUT",Object.fromEntries(new FormData(e.target)));notice("Paramètres enregistrés. Les changements d’identité exigent une nouvelle validation des messages planifiés.");await start();}catch(err){notice(err.message,true);}};
 }catch(err){if(id===renderId){content.innerHTML='<div class="empty">Impossible de charger les données.</div>';notice(err.message,true);}}
}
async function draftDialog(cid,parent){
 const [cs,ps]=await Promise.all([ws("/contacts"),ws("/campaigns")]);
 const contacts=cs.filter(c=>c.verified&&!c.suppressed&&!c.delivery_hold&&(!parent||parent.contact_id===c.id)),campaigns=ps.filter(c=>(!cid||cid===c.id));
 if(!contacts.length||!campaigns.length)throw Error("Crée une campagne et vérifie au moins un contact.");
 dialog(parent?"Préparer une relance":"Nouveau brouillon",form(select("campaign_id","Campagne",campaigns.map(c=>[c.id,c.name]))+select("contact_id","Contact",contacts.map(c=>[c.id,c.email]))+'<label class="span2 check"><input name="generate" type="checkbox" checked> Générer avec l’IA</label>'+input("subject","Objet (si rédaction manuelle)","","text",false)+area("body","Message (si rédaction manuelle)","",false),"Créer le brouillon"),async d=>{await ws("/messages","POST",{...d,contact_id:Number(d.contact_id),campaign_id:Number(d.campaign_id),generate:d.generate==="on",...(parent?{parent_id:parent.id}:{})});tab="messages";});
}
function localDateAt(ms){const t=new Date(ms);return new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,16);}
async function reviewBatch(ids){
 const previews=await Promise.all(ids.map(id=>ws("/messages/"+id+"/preview")));
 const blocks=previews.map((p,i)=>'<div class="span2 batch-review"><p><strong>À : </strong>'+h(p.recipient)+'<br><strong>De : </strong>'+h(p.sender_name)+' &lt;'+h(p.sender)+'&gt;</p><h3>'+h(p.subject)+'</h3><pre>'+h(p.body)+'</pre>'+input("scheduled_"+i,"Date et heure locales",localDateAt(Date.now()+120000+i*300000),"datetime-local")+'<label class="check"><input type="checkbox" name="approved_'+i+'" required> Je valide ce message exact, son destinataire et son horaire.</label></div>');
 dialog("Relire et valider le lot",form('<p class="hint span2">Mode : '+h(me.mode==="live"?"envoi réel":"simulation")+'. Chaque message doit être validé. Les limites d’envoi et exclusions restent actives.</p>'+blocks.join("")+'<label class="check span2"><input type="checkbox" name="confirmed" required> Je confirme l’ensemble du lot.</label>',"Planifier le lot"),d=>ws("/approvals/batch","POST",{confirmed:d.confirmed==="on",reviewed_mode:me.mode,items:previews.map((p,i)=>({message_id:ids[i],confirmed:d["approved_"+i]==="on",scheduled:new Date(d["scheduled_"+i]).toISOString(),reviewed_body:p.body,reviewed_subject:p.subject,reviewed_sender:p.sender,reviewed_sender_name:p.sender_name,reviewed_recipient:p.recipient}))}));
}
$("#content").onclick=async e=>{
 const b=e.target.closest("[data-action]");if(!b)return;const action=b.dataset.action,id=Number(b.dataset.id);const c=cached.contacts?.find(x=>x.id===id),m=cached.messages?.find(x=>x.id===id),p=cached.campaigns?.find(x=>x.id===id),reply=cached.replies?.find(x=>x.id===id),prospect=cached.prospects?.find(x=>x.id===id),plan=cached.plans?.find(x=>x.id===id),member=cached.members?.find(x=>x.id===id);
 try{
 if(action==="goto"){tab=b.dataset.id;return render();}
 if(action==="contact")dialog("Ajouter un contact",form(input("email","E-mail","","email")+input("name","Nom","","text",false)+input("organization","Organisation","","text",false)+input("source","Source vérifiable","","text",false)+area("basis","Justification du contact","",false)+area("notes","Contexte professionnel vérifié","",false),"Ajouter"),d=>ws("/contacts","POST",d));
 if(action==="import")dialog("Importer des contacts",form('<p class="hint span2">CSV UTF-8, max. 100 lignes. Colonnes : email,name,organization,source,basis,notes. Les contacts importés doivent être vérifiés.</p>'+area("csv","Contenu CSV","email,name,organization,source,basis,notes\n"),"Importer"),d=>ws("/contacts/import","POST",d));
 if(action==="verify")dialog("Vérifier le contact",form(input("source","Source",c.source)+area("basis","Justification documentée",c.basis)+'<label class="check span2"><input name="confirmed" required type="checkbox"> J’ai vérifié l’adresse, la pertinence et le droit de contacter cette personne, ainsi que les règles applicables.</label>',"Confirmer"),d=>ws("/contacts/"+id+"/verify","POST",{...d,confirmed:d.confirmed==="on"}));
 if(action==="suppress"||action==="manual-suppress")dialog("Exclure une adresse",form(input("email","Adresse",c?.email||"","email")+input("reason","Motif","Demande de désinscription"),"Exclure"),d=>ws("/suppress","POST",d));
 if(action==="campaign")dialog("Nouvelle campagne",form(input("name","Nom")+area("objective","Objectif / public cible"),"Créer"),d=>ws("/campaigns","POST",d));
 if(action==="campaign-status"){await ws("/campaigns/"+id+"/status","POST",{status:p.status==="active"?"paused":"active"});notice("Statut mis à jour.");return render();}
 if(action==="followup-auto"){if(!confirm(p.auto_followup?"Désactiver les nouvelles propositions automatiques ?":"Activer la préparation d’une relance après 7 jours sans réponse ? Chaque message exige encore une validation humaine."))return;await ws("/campaigns/"+id+"/automation","PUT",{auto_followup:!p.auto_followup});return render();}
 if(action==="research-plan")dialog("Recherche récurrente",form(input("name","Nom de la recherche")+input("query","Critères (organisation, secteur, ville)")+select("interval_hours","Fréquence",[[24,"Tous les jours"],[72,"Tous les 3 jours"],[168,"Toutes les semaines"]]),"Activer"),d=>ws("/research-plans","POST",{...d,interval_hours:Number(d.interval_hours)}));
 if(action==="research-toggle"){await ws("/research-plans/"+id,"PUT",{active:!plan.active});return render();}
 if(action==="prospect-archive"){await ws("/prospects/"+id+"/archive","POST");return render();}
 if(action==="prospect-convert")dialog("Associer un contact professionnel",form('<p class="hint span2">Vérifie la source de l’adresse de l’organisation. Le contact devra ensuite être approuvé par un responsable.</p>'+input("email","Adresse e-mail","","email")+input("organization","Organisation",prospect.title.slice(0,200))+input("name","Nom (facultatif)","","text",false)+input("source","Source de l’adresse",prospect.url)+area("basis","Justification documentée","",false)+area("notes","Contexte professionnel vérifié","",false)+'<label class="check span2"><input type="checkbox" name="confirmed_source" required> Je confirme que cette adresse est professionnelle et sourcée.</label>',"Créer un contact à vérifier"),d=>ws("/prospects/"+id+"/contact","POST",{...d,confirmed_source:d.confirmed_source==="on"}));
 if(action==="job-cancel"){if(!confirm("Annuler cette génération de brouillon ?"))return;await ws("/draft-jobs/"+id+"/cancel","POST");return render();}
 if(action==="member-remove"){if(!confirm("Retirer ce membre de cet espace et révoquer ses validations planifiées ?"))return;await ws("/members/"+id,"DELETE");return render();}
 if(action==="member-disable"){if(!confirm(member.disabled?"Réactiver ce compte ?":"Désactiver ce compte dans tous les espaces et révoquer ses sessions ?"))return;await api("/users/"+id+"/disable","POST",{disabled:!member.disabled});return render();}
 if(action==="approve-batch"){
  const drafts=(cached.messages||[]).filter(x=>x.status==="draft");
  dialog("Choisir les brouillons à relire",form('<p class="hint span2">Choisis 1 à 10 messages. Tu vérifieras chaque contenu et chaque horaire à l’étape suivante.</p>'+drafts.map(m=>'<label class="check span2"><input type="checkbox" name="messages" value="'+m.id+'">'+h(m.email)+' — '+h(m.subject)+'</label>').join(""),"Relire la sélection"),async(d,f)=>{
   const ids=new FormData(f).getAll("messages").map(Number);
   if(ids.length<1||ids.length>10)throw Error("Choisis entre 1 et 10 messages.");
   const workspace=w;
   setTimeout(()=>{if(w===workspace)reviewBatch(ids).catch(err=>notice(err.message,true));},120);
  });
 }
 if(action==="reply-review"){
  const opts=Object.entries(replyLabels).sort((a,b)=>a[0]===reply.category?-1:b[0]===reply.category?1:0);
  dialog("Qualifier la réponse",form(select("category","Qualification",opts)+area("note","Observation",reply.review_note||"",false),"Enregistrer"),d=>ws("/replies/"+id+"/review","PUT",d));
 }
 if(action==="draft")await draftDialog(id||null,null);
 if(action==="batch"){
  const [cs,ps]=await Promise.all([ws("/contacts"),ws("/campaigns")]);const contacts=cs.filter(c=>c.verified&&!c.suppressed&&!c.delivery_hold), campaigns=ps.filter(p=>!id||p.id===id);
  if(!contacts.length||!campaigns.length)throw Error("Crée une campagne et vérifie des contacts.");
  dialog("Génération par lot",form(select("campaign_id","Campagne",campaigns.map(p=>[p.id,p.name]))+'<p class="span2 hint">Sélectionne jusqu’à 10 contacts. Seuls des brouillons sont générés.</p>'+contacts.map(c=>'<label class="span2 check"><input type="checkbox" name="contact" value="'+c.id+'">'+h(c.email)+'</label>').join(""),"Lancer"),async(d,f)=>{const ids=new FormData(f).getAll("contact").map(Number);await ws("/draft-jobs","POST",{campaign_id:Number(d.campaign_id),contact_ids:ids});tab="messages";});
 }
 if(action==="reconcile")dialog("Résoudre un incident",form('<p class="span2 hint">Arrête le worker avant de résoudre un état en cours, et vérifie les journaux SMTP. Aucun renvoi automatique.</p>'+select("result","Résultat vérifié",[["sent","Accepté SMTP"],["cancelled","Annulé (absence d’envoi confirmée)"]])+area("note","Justificatif")+'<label class="span2 check"><input type="checkbox" name="confirmed" required> J’ai vérifié le résultat dans les journaux et le worker est arrêté si nécessaire.</label>',"Résoudre"),d=>ws("/messages/"+id+"/reconcile","POST",{...d,confirmed:d.confirmed==="on"}));
 if(action==="followup")await draftDialog(m.campaign_id,m);
 if(action==="view"){const x=await ws("/messages/"+id+"/preview");dialog("Aperçu",'<p class="hint">De : '+h(x.sender_name)+" &lt;"+h(x.sender||"À configurer")+"&gt;"+'<br>À : '+h(m.email)+'</p><h3>'+h(x.subject)+'</h3><pre>'+h(x.body)+'</pre>');}
 if(action==="edit")dialog("Modifier le brouillon",form(input("subject","Objet",m.subject)+area("body","Message",m.body)),d=>ws("/messages/"+id,"PUT",d));
 if(action==="approve"){
  const x=await ws("/messages/"+id+"/preview");const t=new Date(Date.now()+60000);const local=new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,16);
  dialog("Valider et planifier",form('<div class="span2"><p>De : '+h(x.sender_name)+" &lt;"+h(x.sender)+"&gt;"+'<br>À : '+h(m.email)+'</p><h3>'+h(x.subject)+'</h3><pre>'+h(x.body)+'</pre></div>'+input("scheduled","Date et heure locale",local,"datetime-local")+'<label class="check span2"><input type="checkbox" name="confirmed" required> Je valide ce contenu exact et son destinataire pour '+(me.mode==="live"?"l’envoi réel":"la simulation")+'.</label>',"Planifier"),d=>ws("/messages/"+id+"/approve","POST",{scheduled:new Date(d.scheduled).toISOString(),confirmed:d.confirmed==="on",reviewed_body:x.body,reviewed_subject:x.subject,reviewed_sender:x.sender,reviewed_sender_name:x.sender_name,reviewed_recipient:x.recipient,reviewed_mode:me.mode}));
 }
 if(action==="cancel"||action==="reset"){if(!confirm("Confirmer cette action ?"))return;await ws("/messages/"+id+"/"+action,"POST");return render();}
 if(action==="feedback")dialog("Évaluer le message",form(select("rating","Évaluation",[[1,"Approche réussie"],[-1,"À améliorer"]])+area("note","Observation utile pour les futurs brouillons"),"Enregistrer"),d=>ws("/feedback","POST",{message_id:id,rating:Number(d.rating),note:d.note}));
 if(action==="member")dialog("Ajouter un membre",form(input("email","E-mail","","email")+input("password","Mot de passe initial (si nouveau compte)","","password",false)+select("role","Rôle",[["viewer","Lecture"],["editor","Rédaction"],["manager","Responsable"]]),"Ajouter"),d=>ws("/members","POST",d));
 if(action==="dispatch-toggle"){const paused=!cached.settings.dispatch_paused;if(!confirm(paused?"Suspendre les transmissions et retirer les validations en attente ?":"Reprendre les transmissions ? Les brouillons nécessitent une nouvelle validation."))return;await ws("/dispatch","PUT",{paused,confirmed:true});return render();}
 if(action==="key")dialog("Créer une clé API",form(input("name","Nom de l’intégration")+select("scope","Portée",[["read","Consultation"],["prepare","Préparation de brouillons"]])+input("valid_days","Durée en jours (1 à 365)","90","number"),"Créer"),async d=>{const r=await ws("/keys","POST",{...d,valid_days:Number(d.valid_days)});setTimeout(()=>dialog("Clé API — à conserver",'<p class="hint">Copie cette clé maintenant. Elle ne sera plus affichée. Ne la place jamais dans le navigateur ni sur GitHub.</p><pre>'+h(r.token)+'</pre>'),100);});
 if(action==="revoke"){if(!confirm("Révoquer cette clé ?"))return;await ws("/keys/"+id+"/revoke","POST");return render();}
 }catch(err){notice(err.message,true);}
};
start().catch(()=>{});
