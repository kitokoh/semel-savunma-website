import { useEffect, useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { localAvailability, localReply } from "./browserMailAI";
import { mailboxUi, signedBody, signatureKey } from "./mailbox-compose";
import { Link } from "wouter";
import { Inbox, Send, PenLine, RefreshCw, Sparkles } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { mailCopy } from "./mailCopy";

const field = "input w-full border-paper/20 bg-ink text-paper";
const plain = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const primary = "btn btn--sm btn--primary disabled:opacity-40";
const card = "min-w-0 rounded-xl border border-paper/15 bg-steel p-4 sm:p-6";
type Account = "info" | "contact" | "resend";
type Folder = "inbox" | "sent";
type Draft = { to:string; subject:string; body:string; nonce:string; messageId?:string; withSignature:boolean };

export default function AdminMailbox() {
  const {locale,t} = useI18n();
  const c = mailCopy[locale];
  const u = mailboxUi[locale];
  const { user } = useAuth();
  const status = trpc.mailbox.status.useQuery();
  const [choice,choose] = useState<Account>();
  const account = choice ?? "info";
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
  const [filter, setFilter] = useState("");
  const [signature, setSignature] = useState("");
  const [signatureError, setSignatureError] = useState(false);
  const [notes, setNotes] = useState("");
  const [useBrowser, setUseBrowser] = useState(false);
  const lang = locale === "fr" ? "fr" : "en";
  const browserCheck = useQuery({queryKey:["mailBrowserAI",lang], queryFn:()=>localAvailability(lang)});
  const aiStatus = trpc.integrations.localMailDraftStatus.useQuery();
  const serverAI = trpc.integrations.localMailDraft.useMutation({retry:false,gcTime:0});
  const browserAI = useMutation({retry:false,gcTime:0,mutationFn:async (text:string)=>({subject:"",body:await localReply(text,lang)})});
  const useLocalDevice = useBrowser || !aiStatus.data?.configured;
  const ai = useLocalDevice ? browserAI : serverAI;
  const canSuggest = useLocalDevice ? !!browserCheck.data && browserCheck.data !== "unavailable" : !!aiStatus.data?.configured;
  const key = !remote && user?.id ? signatureKey(user.id,account) : "";
  useEffect(() => {
    setSignatureError(false);
    try { setSignature(key ? localStorage.getItem(key) ?? "" : ""); }
    catch { setSignature(""); setSignatureError(true); }
  }, [key]);
  const bodyToSend = draft ? signedBody(draft.body,draft.withSignature ? signature : "") : "";
  const normalized = filter.trim().toLocaleLowerCase(locale);
  const visible = list.data?.data.filter(m => !normalized ||
    [m.subject,m.from,m.to?.join(" ")].some(text=>text?.toLocaleLowerCase(locale).includes(normalized)));
  function resetSuggestion() {
    setNotes(""); browserAI.reset(); serverAI.reset();
  }
  const utils = trpc.useUtils();
  const send = trpc.mailbox.send.useMutation({retry:false,gcTime:0,onSuccess:()=>{
    edit(undefined); resetSuggestion(); select(""); setPages([]); setFolder("sent");
    notify("Postfix · "+c.queued);
    void utils.mailbox.list.invalidate();
  }});
  const busy = send.isPending || serverAI.isPending || browserAI.isPending;
  function leave() {
    if (busy || (draft && !window.confirm(c.discard))) return false;
    edit(undefined); resetSuggestion(); send.reset(); select(""); notify("");
    return true;
  }
  function compose(reply:boolean) {
    if (!leave()) return;
    const subject = selected?.subject || "";
    edit({to:reply ? read.data?.reply || "" : "",subject:reply ? (/^re:/i.test(subject)?subject:"Re: "+subject) : "",
      body:"",nonce:crypto.randomUUID(),messageId:reply?read.data?.messageId:undefined,
      withSignature:!!signature});
  }
  function update(value:Partial<Draft>) {
    if (draft) edit({...draft,...value,nonce:crypto.randomUUID()});
    send.reset();
  }
  function saveSignature() {
    if (!key) return;
    try {
      if (signature.trim()) localStorage.setItem(key,signature.trim());
      else localStorage.removeItem(key);
      setSignatureError(false); notify(u.signatureSaved);
    } catch { setSignatureError(true); }
  }
  function changeScope() { setFilter(""); setPages([]); }
  return <AdminShell>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper/15 bg-steel p-4 sm:p-5">
      <div><h2 className="font-display text-3xl text-paper">{t("adm.mailbox")}</h2>
        <p className="mt-1 text-sm text-paper/70">{u.intro}</p></div>
      <select className={field+" sm:w-auto"} aria-label={t("adm.mailbox")} value={account}
        onChange={e=>{if(leave()){choose(e.target.value as Account);changeScope()}}}>
        <option value="info">info@semelsavunma.com.tr</option>
        <option value="contact">contact@semelsavunma.com.tr</option>
        {status.data?.configured && <option value="resend">Resend</option>}
      </select>
      <button className={primary} disabled={!ready || busy || remote} onClick={()=>compose(false)}><PenLine size={16}/>{c.write}</button>
    </div>
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {(["inbox","sent"] as const).map(f=><button key={f} className={folder===f?primary:plain}
        aria-pressed={folder===f} onClick={()=>{if(leave()){setFolder(f);changeScope()}}}>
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
    {key && <details className="mb-4 rounded border border-paper/15 bg-steel px-4 py-3 text-sm">
      <summary className="cursor-pointer text-brand-soft">{u.signature}</summary>
      <label className="mt-3 block text-paper">{u.signatureLocal}
        <textarea className={field+" mt-1 min-h-24"} dir="auto" maxLength={1200} value={signature}
          onChange={e=>{setSignature(e.target.value);if(draft) update({})}}/>
      </label>
      <button type="button" className={plain+" mt-2"} disabled={busy} onClick={saveSignature}>{c.save}</button>
      {signatureError && <p role="alert" className="mt-2 text-amber-200">{u.signatureError}</p>}
    </details>}
    {notice && <p role="status" className="mb-3 text-emerald-300">{notice}</p>}
    {(status.error || list.error || read.error || (status.data && !ready)) &&
      <p role="alert" className="mb-3 text-amber-200">{remote?c.error:c.offline} {list.error?.message || read.error?.message}</p>}
    <div className="grid items-start gap-4 text-paper lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className="min-w-0 overflow-hidden rounded-xl border border-paper/15 bg-steel">
        {(status.isLoading || list.isLoading) && <p className="p-5">{t("adm.loading")}</p>}
        {list.data?.data.length===0 && <p className="p-5 text-paper/60">{c.empty}</p>}
        {!!list.data?.data.length && <label className="block border-b border-paper/15 px-4 py-3 text-sm text-paper/75">{u.filter}
          <input type="search" className={field+" mt-1"} value={filter} maxLength={180} onChange={e=>setFilter(e.target.value)}/>
        </label>}
        {!!normalized && visible?.length===0 && <p className="px-4 py-3 text-paper/70">{u.noMatch}</p>}
        <div className="max-h-80 overflow-y-auto lg:max-h-[60vh]">
          {visible?.map(m=><button key={m.id} aria-pressed={id===m.id}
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
        if (!busy && !remote && bodyToSend.length <= 50000) send.mutate({account,to:draft.to,subject:draft.subject,body:bodyToSend,nonce:draft.nonce,messageId:draft.messageId});
      }}>
        <h3 className="font-display text-xl">{draft.messageId?c.reply:c.write}</h3><p className="break-all text-sm text-paper/70">{from}</p>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block">{c.to}<input type="email" required className={field} value={draft.to} onChange={e=>update({to:e.target.value})}/></label>
          <label className="block">{c.subject}<input required maxLength={500} className={field} value={draft.subject} onChange={e=>update({subject:e.target.value})}/></label>
          <details className="rounded border border-paper/15 p-3">
            <summary className="cursor-pointer text-brand-soft">{u.draftHelp}</summary>
            <p className="my-2 text-sm text-paper/70">{u.notesHelp}</p>
            {aiStatus.data?.configured && <label className="block text-sm">
              <input type="checkbox" className="me-2" checked={useBrowser}
                onChange={e=>{setUseBrowser(e.target.checked);resetSuggestion()}}/> Chrome · Gemini Nano
            </label>}
            {!canSuggest ? <p className="my-2 text-sm text-paper/75">{c.unsupported}{" "}
              <Link className="text-brand-soft underline" href="/admin/integrations">{t("adm.integrations")}</Link>
            </p> : <label className="my-2 block text-sm">{u.notes}
              <textarea className={field+" min-h-24"} dir="auto" maxLength={2000} value={notes}
                onChange={e=>{browserAI.reset();serverAI.reset();setNotes(e.target.value)}}/>
            </label>}
            <button type="button" className={plain} disabled={!canSuggest || !notes.trim()}
              onClick={()=>{if(useLocalDevice) browserAI.mutate(notes);else serverAI.mutate({notes,locale})}}>
              <Sparkles size={15}/>{ai.isPending?t("adm.loading"):u.draftHelp}</button>
            {ai.error && <p role="alert" className="text-amber-200">{c.error}</p>}
            {ai.data && <div className="mt-3 rounded border border-paper/15 p-3" aria-live="polite">
              {ai.data.subject && <strong dir="auto">{ai.data.subject}</strong>}
              <p className="mb-3 whitespace-pre-wrap break-words" dir="auto">{ai.data.body}</p>
              <button type="button" className={plain} onClick={()=>{
                const value = ai.data;
                if (!value) return;
                update({subject:draft.subject || value.subject,body:[draft.body,value.body].filter(Boolean).join("\n\n")});
                resetSuggestion();
              }}>{c.use}</button>
            </div>}
          </details>
          <label className="block">{c.body}<textarea dir="auto" className={field+" min-h-48"} required maxLength={50000}
            value={draft.body} onChange={e=>update({body:e.target.value})}/></label>
          {!!signature.trim() && <div className="rounded border border-paper/15 px-3 py-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.withSignature} onChange={e=>update({withSignature:e.target.checked})}/>
              {u.includeSignature}
            </label>
            {draft.withSignature && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-paper/70" dir="auto">{signature.trim()}</p>}
          </div>}
        </fieldset>
        {bodyToSend.length > 50000 && <p role="alert" className="text-amber-200">{u.tooLong}</p>}
        {send.error && <p role="alert">{c.error} {send.error.message}</p>}
        <button type="submit" className={primary} disabled={busy || bodyToSend.length > 50000 || !draft.body.trim() || !draft.subject.trim()}>{send.isPending?t("adm.loading"):c.send}</button>
        <button type="button" className={plain} disabled={busy} onClick={leave}>{c.close}</button>
      </form> : selected ? <article className={card+" space-y-4 [overflow-wrap:anywhere]"}>
        <h3 className="text-xl font-semibold" dir="auto">{selected.subject || "—"}</h3>
        <p className="text-sm text-paper/75" dir="auto">{selected.from} → {selected.to?.join(", ")}</p>
        <time className="block text-xs text-paper/65">{new Date(selected.created_at).toLocaleString(locale)}</time>
        {selected.logOnly && <p>{c.log}</p>}
        {read.isLoading && <p>{t("adm.loading")}</p>}
        {read.data && <><div dir="auto" className="whitespace-pre-wrap border-t border-paper/15 pt-4">{read.data.body || "—"}</div>
          {folder==="inbox" && !remote && <button className={primary} onClick={()=>compose(true)}>{c.reply}</button>}</>}
      </article> : <div className={card+" text-sm text-paper/60"}>{c.pick}</div>}
    </div>
  </AdminShell>;
}
