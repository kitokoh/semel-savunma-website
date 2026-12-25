// No external dependencies, no storage, no insertion of document HTML.
"use strict";
const $=id=>document.getElementById(id);
let token="", role="", selected=null, offset=0, generation=0, requestKey=null;
const names={translate:"Traduction",summarize:"Résumé",rewrite:"Reformulation",extract_actions:"Actions"};
const states={queued:"En attente",running:"En cours",review:"À valider",approved:"Validé",rejected:"Rejeté",canceled:"Annulé",failed:"Échec"};
const status=message=>{$("notice").textContent=message;};
async function api(path, options={}) {
  const current=generation;
  const response=await fetch(path,{...options,cache:"no-store",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json",...options.headers}});
  if(current!==generation) throw new Error("Session expirée");
  if(response.status===401){disconnect();throw new Error("Clé invalide ou révoquée");}
  if(!response.ok) throw new Error("Requête refusée ("+response.status+")");
  return response.json();
}
function disconnect(){
  generation++; token=""; role=""; selected=null; offset=0; requestKey=null;
  $("connection").hidden=false;$("workspace").hidden=true;$("logout").hidden=true;
  for(const id of ["jobs","warnings","events","actions","original","result","state","notice","tenant","counts"]) $(id).replaceChildren();
  $("source").value="";$("token").value="";$("details").hidden=true;$("placeholder").hidden=false;
}
function textList(id,values){$(id).replaceChildren(...values.map(v=>{const li=document.createElement("li");li.textContent=v;return li;}));}
async function loadDetail(id){
  const data=await api("/v1/jobs/"+encodeURIComponent(id));
  if(selected!==id) return;
  $("details").hidden=false;$("placeholder").hidden=true;
  $("state").textContent=states[data.status]||data.status;
  $("original").textContent=data.source;
  $("result").textContent=data.result?.text||"Aucun résultat disponible.";
  textList("warnings",data.result?.warnings||[]);
  textList("events",(data.events||[]).map(e=>new Date(e.created_at*1000).toLocaleString()+" · "+(states[e.action]||e.action)+" · "+e.actor));
  $("actions").replaceChildren();
  let decisions=[];
  if(data.status==="review"&&["owner","reviewer"].includes(role)) decisions.push(["approve","Valider"],["reject","Rejeter"]);
  if(["queued","running","review"].includes(data.status)&&["owner","reviewer","operator"].includes(role)) decisions.push(["cancel","Annuler"]);
  for(const [decision,label] of decisions){
    const btn=document.createElement("button");btn.textContent=label;
    btn.addEventListener("click",async()=>{btn.disabled=true;try{await api("/v1/jobs/"+id+"/decision",{method:"POST",body:JSON.stringify({decision})});await refresh();}catch(e){status(e.message);btn.disabled=false;}});
    $("actions").append(btn);
  }
}
async function refresh(){
  const data=await api("/v1/jobs?limit=20&offset="+offset);
  $("counts").textContent=data.jobs.length+" traitement(s) · page "+(offset/20+1);
  $("prev").disabled=offset===0;$("next").disabled=data.jobs.length<20;
  $("jobs").replaceChildren();
  for(const job of data.jobs){
    const li=document.createElement("li"), btn=document.createElement("button");
    btn.textContent=(names[job.operation]||job.operation)+" · "+job.language.toUpperCase()+" · "+(states[job.status]||job.status)+" · "+new Date(job.created_at*1000).toLocaleString();
    btn.setAttribute("aria-current",String(job.id===selected));
    btn.addEventListener("click",async()=>{selected=job.id;try{await refresh();}catch(e){status(e.message);}});
    li.append(btn);$("jobs").append(li);
  }
  if(selected) await loadDetail(selected);
}
$("connect").addEventListener("submit",async e=>{
  e.preventDefault();token=$("token").value.trim();$("token").value="";
  try{const c=await api("/v1/capabilities");role=c.role;$("tenant").textContent=c.tenant+" · "+role;$("new").hidden=!["owner","operator"].includes(role);$("connection").hidden=true;$("workspace").hidden=false;$("logout").hidden=false;await refresh();status("");}
  catch(e){disconnect();status(e.message);}
});
$("logout").addEventListener("click",disconnect);
$("refresh").addEventListener("click",()=>refresh().catch(e=>status(e.message)));
$("prev").addEventListener("click",()=>{offset=Math.max(0,offset-20);selected=null;$("details").hidden=true;$("placeholder").hidden=false;refresh().catch(e=>status(e.message));});
$("next").addEventListener("click",()=>{offset+=20;selected=null;$("details").hidden=true;$("placeholder").hidden=false;refresh().catch(e=>status(e.message));});
$("submit").addEventListener("submit",async e=>{
  e.preventDefault(); const source=$("source").value;
  if(new TextEncoder().encode(source).length>6000){status("Le texte dépasse 6 000 octets.");return;}
  const payload={operation:$("operation").value,language:$("language").value,source};
  const signature=JSON.stringify(payload);
  if(!requestKey||requestKey.signature!==signature) requestKey={signature,key:crypto.randomUUID()};
  $("create").disabled=true;
  try{const job=await api("/v1/jobs",{method:"POST",body:JSON.stringify({...payload,idempotency_key:requestKey.key})});requestKey=null;$("source").value="";selected=job.id;offset=0;await refresh();status("Traitement enregistré.");}
  catch(e){status(e.message);}finally{$("create").disabled=false;}
});
