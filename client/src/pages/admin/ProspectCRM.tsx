import { useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import {
  parseQualificationLabel, prospectCrmCopy, qualificationLabels, qualificationText,
  type QualificationLabel,
} from "./prospect-crm-qualification";

const field="block w-full min-w-0 rounded-lg border border-paper/25 bg-ink p-2.5 text-sm text-paper";
const button="min-h-10 rounded-lg border border-brand-soft/60 bg-brand-soft/10 px-3 text-sm text-paper hover:bg-brand-soft/20 disabled:opacity-50";
const stages=["new","reviewed","follow_up","closed"] as const;

export type ProspectCrmContact = { id: string; email: string; qualification?: string | null };

export default function ProspectCRM({contacts}:{contacts:ProspectCrmContact[]}) {
  const {user,adminSessionUnavailable,adminSessionChecking}=useAuth();
  const {locale}=useI18n(), c=prospectCrmCopy[locale];
  const [term,setTerm]=useState(""), [id,setId]=useState("");
  if(!user || user.role!=="admin" || adminSessionChecking || adminSessionUnavailable) return null;
  const matches=contacts.filter(r=>r.email.toLowerCase().includes(term.trim().toLowerCase()));
  const selected=matches.find(r=>r.id===id);
  const qualifications=new Map(contacts.map(r=>[r.id,parseQualificationLabel(r.qualification)]));
  return <section className="space-y-4 rounded-xl border border-paper/20 bg-steel p-4 text-paper">
    <h3 className="font-display text-xl font-bold">{c.title}</h3>
    <p className="text-sm text-paper/80">{c.intro}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <input type="search" className={field} aria-label={c.search} placeholder={c.search} value={term}
        onChange={e=>{setTerm(e.target.value);setId("")}} />
      <select className={field} aria-label={c.contact} value={selected?.id??""} onChange={e=>setId(e.target.value)}>
        <option value="">{matches.length ? c.contact+" ("+matches.length+")" : c.empty}</option>
        {matches.map(r=><option key={r.id} value={r.id}>{r.email}</option>)}
      </select>
    </div>
    {selected && <CaseDetail key={user.id+selected.id} viewerId={user.id} contactId={selected.id}
      email={selected.email} qualification={qualifications.get(selected.id) ?? null}/>}
  </section>;
}

function CaseDetail({viewerId,contactId,email,qualification}:{
  viewerId:string; contactId:string; email:string; qualification:QualificationLabel|null;
}) {
  const {locale}=useI18n(), c=prospectCrmCopy[locale];
  const identity={viewerId,contactId};
  const [target,setTarget]=useState("");
  const [pick,setPick]=useState<QualificationLabel|"">(qualification ?? "");
  const [notice,setNotice]=useState<"saved"|"same"|null>(null);
  const q=trpc.prospectCrm.detail.useQuery(identity,{retry:false,gcTime:0,refetchOnMount:"always",refetchInterval:30000});
  const [error,setError]=useState(false);
  const opts={onSuccess:async()=>{setTarget("");setError(false);setNotice(null);await q.refetch()},onError:()=>{setError(true);setNotice(null)}};
  const claim=trpc.prospectCrm.claim.useMutation(opts);
  const change=trpc.prospectCrm.change.useMutation(opts);
  const utils=trpc.useUtils();
  const edit=trpc.prospection.editQualification.useMutation({
    onSuccess:async()=>{
      setNotice("saved");setError(false);
      await Promise.all([q.refetch(),utils.prospection.listContacts.invalidate()]);
    },
    onError:()=>{setError(true);setNotice(null);void utils.prospection.listContacts.invalidate()},
  });
  const pending=change.isPending||edit.isPending;
  if(error || q.isError || q.isPaused) return <button className={button} onClick={()=>{setError(false);void q.refetch()}}>{error?c.error:c.stale}</button>;
  const data=q.data;
  if(!q.isFetchedAfterMount || q.isPlaceholderData || !data || data.viewerId!==viewerId || data.contactId!==contactId) return <p role="status">{c.loading}</p>;
  const record=data.record;
  if(!record) return <button className={button} disabled={claim.isPending} onClick={()=>claim.mutate(identity)}>{c.claim}</button>;
  const base={...identity,revision:record.revision};
  const labels:Record<string,string>={"crm.claim":c.account,"crm.share":c.sharing,"crm.link":c.account,"crm.stage":c.stage,"crm.qualification":c.qualification};
  const current=qualificationText(c,qualification);
  const saveQualification=()=>{
    if(!pick) return;
    if(pick===qualification){setNotice("same");setError(false);return}
    if(record.owner) edit.mutate({id:contactId,viewerId,revision:record.revision,qualification:pick});
  };
  return <fieldset disabled={pending} className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper/20 pt-4">
      <div><bdi className="break-all font-medium">{email}</bdi><p className="text-sm text-brand-soft">{record.owner?c.owner:c.colleague}</p></div>
      <select className={field+" sm:max-w-48"} value={record.stage} aria-label={c.stage}
        onChange={e=>change.mutate({...base,action:"stage",stage:e.target.value as typeof stages[number]})}>
        {stages.map((stage,i)=><option key={stage} value={stage}>{c.stages[i]}</option>)}
      </select>
    </div>
    <div className="space-y-2 rounded-lg border border-paper/20 p-3">
      <p className="text-sm"><span className="text-paper/70">{c.qualification} : </span>
        <span className="rounded-full border border-brand-soft/40 px-2 py-0.5 text-xs text-paper/80">{current ?? c.unqualified}</span></p>
      <p className="text-xs text-paper/70">{c.qualificationHelp}</p>
      <p className="text-xs font-medium text-amber-200">{c.notConsent}</p>
      <div className="flex flex-wrap items-end gap-2">
        <select className={field+" sm:max-w-56"} aria-label={c.qualification} value={pick}
          disabled={!record.owner || edit.isPending} onChange={e=>{setPick(e.target.value as QualificationLabel|"");setNotice(null)}}>
          <option value="">{c.unqualified}</option>
          {qualificationLabels.map(value=><option key={value} value={value}>{c.values[value]}</option>)}
        </select>
        <button type="button" className={button} disabled={!record.owner || !pick || edit.isPending} onClick={saveQualification}>{c.save}</button>
      </div>
      {!record.owner && <p className="text-xs text-paper/70">{c.notOwner}</p>}
      {notice==="saved" && <p role="status" className="text-xs text-brand-soft">{c.saved}</p>}
      {notice==="same" && <p role="status" className="text-xs text-paper/70">{c.same}</p>}
    </div>
    {record.owner && <div className="grid gap-3 md:grid-cols-2">
      <div className="space-y-3 rounded-lg border border-paper/20 p-3">
        <strong>{c.colleague}</strong>
        {record.colleague ? <><p>{data.admins.find(a=>a.id===record.colleague)?.label??"—"}</p>
          <button className={button} onClick={()=>change.mutate({...base,action:"share",colleagueId:null})}>{c.revoke}</button></> :
          <><select aria-label={c.colleague} className={field} value={target} onChange={e=>setTarget(e.target.value)}>
            <option value="">{c.privateAccess}</option>{data.admins.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
          </select><button className={button} disabled={!target} onClick={()=>change.mutate({...base,action:"share",colleagueId:target})}>{c.share}</button></>}
      </div>
      <div className="space-y-3 rounded-lg border border-paper/20 p-3">
        <strong>{c.account}</strong>
        <p className="text-sm text-paper/80">{record.linked?c.linked:record.candidate?c.candidate:c.noAccount}</p>
        {(record.linked || record.candidate) && <button className={button}
          onClick={()=>change.mutate({...base,action:"link",customerId:record.linked?null:record.candidate})}>
          {record.linked?c.unlink:c.confirmLink}</button>}
      </div>
    </div>}
    <h4 className="font-medium">{c.activity}</h4>
    <ol className="divide-y divide-paper/10 text-sm">{data.history.map(h=><li key={h.revision}
      className="flex flex-wrap justify-between gap-2 py-2"><span>{labels[h.action]} · <bdi>{h.actor}</bdi></span>
      <time className="text-paper/75">{new Date(h.at).toLocaleString(locale)}</time></li>)}</ol>
  </fieldset>;
}
