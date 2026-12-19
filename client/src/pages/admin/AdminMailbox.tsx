import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { localAvailability, localReply, sampleMail } from "./browserMailAI";
import { Link } from "wouter";
import { Inbox, Send, PenLine, RefreshCw, Sparkles } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { mailCopy } from "./mailCopy";

const field = "input w-full border-paper/20 bg-ink text-paper";
const plain = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const primary = "btn btn--sm btn--primary disabled:opacity-40";
const card = "min-w-0 border border-paper/15 bg-steel p-5";
type Account = "info" | "contact" | "resend";
type Folder = "inbox" | "sent";
type Draft = { to:string; subject:string; body:string; nonce:string; messageId?:string; excerpt?:string };

function useReplyAI() {
  const { locale,t } = useI18n();
  const c = mailCopy[locale];
  const api = trpc.useUtils().client;
  const status = trpc.mailbox.status.useQuery();
  const [provider,choose] = useState<"chrome"|"openrouter">();
  const local = (provider ?? (status.data?.ai ? "openrouter" : "chrome")) === "chrome";
  const [lang,language] = useState<"fr"|"en">(locale==="en"?"en":"fr");
  const check = useQuery({queryKey:["mailLocalAI",lang],queryFn:()=>localAvailability(lang),enabled:local});
  const ai = useMutation({retry:false,gcTime:0,mutationFn:(excerpt:string)=>
    local ? localReply(excerpt,lang) : api.mailbox.suggest.mutate({excerpt}),
    onSuccess:()=>{if(local) void check.refetch()}});
  const available = local ? !!check.data && check.data!=="unavailable" : !!status.data?.ai;
  const controls = <div className="my-3 space-y-2 text-sm text-paper/80">
    <div className="flex flex-wrap gap-2">
      <select aria-label={c.ai} disabled={ai.isPending} value={local?"chrome":"openrouter"} className={field+" sm:w-auto"}
        onChange={e=>{ai.reset();choose(e.target.value==="chrome"?"chrome":"openrouter")}}>
        <option value="chrome">Chrome · Gemini Nano</option>
        <option value="openrouter">OpenRouter · openrouter/free</option>
      </select>
      {local && <select disabled={ai.isPending} className={field+" sm:w-auto"} value={lang} aria-label={c.replyLanguage}
        onChange={e=>{ai.reset();language(e.target.value==="en"?"en":"fr")}}>
        <option value="fr">Français</option><option value="en">English</option>
      </select>}
    </div>
    <p>{local ? (check.data==="unavailable"?c.unsupported:c.local) : c.notice}</p>
    {!local && !available && <Link className="underline" href="/admin/integrations">{t("adm.integrations")} · OpenRouter</Link>}
  </div>;
  const label = ai.isPending?t("adm.loading"):local && check.data==="downloadable"?c.download:c.ai;
  return {...ai,available,controls,label,lang};
}

export function MailAISettings() {
  const {locale,t} = useI18n();
  const c = mailCopy[locale];
  const status = trpc.mailbox.status.useQuery();
  const [key,setKey] = useState("");
  const ai = useReplyAI();
  const example = ai.lang==="en" ? "Hello, could you confirm receipt of this internal test message?" : sampleMail;
  const save = trpc.mailbox.configureAI.useMutation({onSuccess:()=>{
    setKey("");
    void status.refetch();
  }});
  return <section className={card+" mb-5 space-y-3"}>
    <h3 className="flex items-center gap-2 font-display text-xl text-paper"><Sparkles size={18}/>{t("adm.mailbox")} · OpenRouter</h3>
    <p className="text-sm text-paper/70">openrouter/free · {c.ai} {status.data?.ai && " · ✓ "+c.ok}</p>
    {status.data?.canEdit && <a className="inline-block text-sm text-brand-soft underline" href="https://openrouter.ai/settings/keys" rel="noopener noreferrer" target="_blank">{c.getKey} ↗</a>}
    {status.data?.canEdit && <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();save.mutate({key})}}>
      <input className={field+" min-w-48 flex-1"} type="password" autoComplete="new-password" required minLength={10}
        placeholder="OpenRouter API key" aria-label="OpenRouter API key" value={key} onChange={e=>setKey(e.target.value)}/>
      <button className={primary} disabled={save.isPending}>{c.save}</button>
      {status.data.ai && <button type="button" className={plain} disabled={save.isPending}
        onClick={()=>{if(window.confirm(c.clear+" ?")) save.mutate({key:null})}}>{c.clear}</button>}
    </form>}
    {(save.error || status.error) && <p role="alert">{c.error}</p>}
    <div className="border-t border-paper/15 pt-4">
      <h4 className="text-paper">{c.sample}</h4>
      {ai.controls}
      <p className="mb-3 italic text-paper/70">{example}</p>
      <button type="button" className={plain} disabled={ai.isPending || !ai.available}
        onClick={()=>ai.mutate(example)}>{ai.label}</button>
      {ai.error && <p role="alert" className="text-amber-200">{c.error}</p>}
      {ai.data && <p className="mt-3 whitespace-pre-wrap text-paper" dir="auto">{ai.data}</p>}
    </div>
  </section>;
}

export default function AdminMailbox() {
  const {locale,t} = useI18n();
  const c = mailCopy[locale];
  const status = trpc.mailbox.status.useQuery();
  const [choice,choose] = useState<Account>();
  const account = choice ?? (status.data?.local || !status.data?.configured ? "info" : "resend");
  const remote = account === "resend";
  const from = remote ? status.data?.from : account+"@semelsavunma.com.tr";
  const ready = remote ? status.data?.configured : status.data?.local;
  const [folder,setFolder] = useState<Folder>("inbox");
  const [pages,setPages] = useState<string[]>([]);
  const [id,select] = useState("");
  const [draft,edit] = useState<Draft>();
  const [notice,notify] = useState("");
  const list = trpc.mailbox.list.useQuery({account,folder,after:pages.at(-1)},
    {enabled:!!ready,retry:false,refetchInterval:60000,gcTime:0});
  const selected = list.data?.data.find(m=>m.id===id);
  const read = trpc.mailbox.read.useQuery({account,folder,id},
    {enabled:!!selected && !selected.logOnly,retry:false,gcTime:0});
  const ai = useReplyAI();
  const utils = trpc.useUtils();
  const send = trpc.mailbox.send.useMutation({retry:false,gcTime:0,onSuccess:()=>{
    edit(undefined); ai.reset(); select(""); setPages([]); setFolder("sent");
    notify(remote ? c.accepted : "Postfix · "+c.queued);
    void utils.mailbox.list.invalidate();
  }});
  const busy = send.isPending || ai.isPending;
  function leave() {
    if (busy || (draft && !window.confirm(c.discard))) return false;
    edit(undefined); ai.reset(); send.reset(); select(""); notify("");
    return true;
  }
  function compose(reply:boolean) {
    if (!leave()) return;
    const subject = selected?.subject || "";
    edit({to:reply ? read.data?.reply || "" : "",subject:reply ? (/^re:/i.test(subject)?subject:"Re: "+subject) : "",
      body:"",nonce:crypto.randomUUID(),messageId:reply?read.data?.messageId:undefined,
      excerpt:reply ? (subject+"\n"+(read.data?.body || "")).slice(0,8000) : undefined});
  }
  function update(value:Partial<Draft>) {
    if (draft) edit({...draft,...value,nonce:crypto.randomUUID()});
    send.reset();
  }
  return <AdminShell>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl text-paper">{t("adm.mailbox")}</h2>
      <select className={field+" sm:w-auto"} aria-label={t("adm.mailbox")} value={account}
        onChange={e=>{if(leave()){choose(e.target.value as Account);setPages([])}}}>
        <option value="info">info@semelsavunma.com.tr</option>
        <option value="contact">contact@semelsavunma.com.tr</option>
        <option value="resend">Resend</option>
      </select>
      <button className={primary} disabled={!ready || busy} onClick={()=>compose(false)}><PenLine size={16}/>{c.write}</button>
    </div>
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {(["inbox","sent"] as const).map(f=><button key={f} className={folder===f?primary:plain}
        aria-pressed={folder===f} onClick={()=>{if(leave()){setFolder(f);setPages([])}}}>
        {f==="inbox"?<Inbox size={16}/>:<Send size={16}/>}{c[f]}</button>)}
      <button className={plain} disabled={!ready || list.isFetching} onClick={()=>void list.refetch()}><RefreshCw size={16}/>{c.refresh}</button>
      <Link className="ms-auto text-sm text-brand-soft underline" href="/admin/integrations">{t("adm.integrations")}</Link>
    </div>
    {remote && <p className="mb-3 text-sm text-paper/70">{c.setup}</p>}
    {!remote && <details className="mb-4 text-sm text-paper/75">
      <summary className="cursor-pointer text-brand-soft">IMAP · Outlook / Thunderbird</summary>
      <p className="my-2">{c.direct}</p>
      <p className="break-words font-mono" dir="ltr">{from} · mail.semelsavunma.com.tr · 993 · SSL/TLS</p>
    </details>}
    {notice && <p role="status" className="mb-3 text-emerald-300">{notice}</p>}
    {(status.error || list.error || read.error || (status.data && !ready)) &&
      <p role="alert" className="mb-3 text-amber-200">{remote?c.error:c.offline} {list.error?.message || read.error?.message}</p>}
    <div className="grid items-start gap-4 text-paper lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className="min-w-0 border border-paper/15 bg-steel">
        {(status.isLoading || list.isLoading) && <p className="p-5">{t("adm.loading")}</p>}
        {list.data?.data.length===0 && <p className="p-5 text-paper/60">{c.empty}</p>}
        <div className="max-h-80 overflow-y-auto lg:max-h-[60vh]">
          {list.data?.data.map(m=><button key={m.id} aria-pressed={id===m.id}
            className="block w-full border-b border-paper/10 p-4 text-start hover:bg-paper/5 aria-pressed:bg-brand/20"
            onClick={()=>{if(leave()) select(m.id)}}>
            <span className="block truncate text-xs text-paper/65">{folder==="sent"?m.to?.join(", "):m.from}</span>
            <strong className="my-1 block truncate" dir="auto">{m.logOnly?c.log:m.subject || "—"}</strong>
            <span className="text-xs text-paper/60">{new Date(m.created_at).toLocaleString(locale)} · {m.last_event || c.inbox}</span>
          </button>)}
        </div>
        {(pages.length>0 || list.data?.has_more) && <div className="flex justify-between gap-2 p-2">
          <button className={plain} disabled={!pages.length} onClick={()=>{if(leave())setPages(pages.slice(0,-1))}}>{c.prev}</button>
          <button className={plain} disabled={!list.data?.has_more} onClick={()=>{const last=list.data?.data.at(-1);if(last && leave())setPages([...pages,last.id])}}>{c.next}</button>
        </div>}
      </section>
      {draft ? <form className={card+" space-y-4"} onSubmit={e=>{
        e.preventDefault();
        if (!busy) send.mutate({account,to:draft.to,subject:draft.subject,body:draft.body,nonce:draft.nonce,messageId:draft.messageId});
      }}>
        <p className="break-all text-sm text-paper/70">{from}</p>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block">{c.to}<input type="email" required className={field} value={draft.to} onChange={e=>update({to:e.target.value})}/></label>
          <label className="block">{c.subject}<input required maxLength={500} className={field} value={draft.subject} onChange={e=>update({subject:e.target.value})}/></label>
          {draft.excerpt!==undefined && <details className="border border-paper/15 p-3">
            <summary className="cursor-pointer text-brand-soft">{c.ai}</summary>
              {ai.controls}
              <textarea aria-label={c.body} className={field+" min-h-28"} maxLength={8000} value={draft.excerpt}
                onChange={e=>{ai.reset();edit({...draft,excerpt:e.target.value})}}/>
              <button type="button" className={plain} disabled={!ai.available || !draft.excerpt.trim()}
                onClick={()=>ai.mutate(draft.excerpt!)}><Sparkles size={15}/>{ai.label}</button>
              {ai.error && <p role="alert">{c.error} {ai.error.message}</p>}
              {ai.data && <><p className="my-3 whitespace-pre-wrap break-words" dir="auto">{ai.data}</p>
                <button type="button" className={plain} onClick={()=>{update({body:[draft.body,ai.data].filter(Boolean).join("\n\n")});ai.reset()}}>{c.use}</button></>}
          </details>}
          <label className="block">{c.body}<textarea dir="auto" className={field+" min-h-48"} required maxLength={50000}
            value={draft.body} onChange={e=>update({body:e.target.value})}/></label>
        </fieldset>
        {send.error && <p role="alert">{c.error} {send.error.message}</p>}
        <button type="submit" className={primary} disabled={busy || !draft.body.trim() || !draft.subject.trim()}>{send.isPending?t("adm.loading"):c.send}</button>
        <button type="button" className={plain} disabled={busy} onClick={leave}>{c.close}</button>
      </form> : selected ? <article className={card+" space-y-4 [overflow-wrap:anywhere]"}>
        <h3 className="text-xl font-semibold" dir="auto">{selected.subject || "—"}</h3>
        <p className="text-sm text-paper/65">{selected.from} → {selected.to?.join(", ")}</p>
        {selected.logOnly && <p>{c.log}</p>}
        {read.isLoading && <p>{t("adm.loading")}</p>}
        {read.data && <><div dir="auto" className="whitespace-pre-wrap border-t border-paper/15 pt-4">{read.data.body || "—"}</div>
          {folder==="inbox" && <button className={primary} onClick={()=>compose(true)}>{c.reply}</button>}</>}
      </article> : <div className={card+" text-sm text-paper/60"}>{c.pick}</div>}
    </div>
  </AdminShell>;
}
