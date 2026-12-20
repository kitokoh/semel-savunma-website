import { useId, useRef, useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { localAvailability, localReply } from "./browserMailAI";
import { mailboxUi, signedBody } from "./mailbox-compose";
import { MailboxSignatureEditor, MailboxSignatureForDraft, signatureCopy, useMailboxSignature } from "./MailboxSignature";
import { cloudDraftCopy, cloudProviders, isCloudProvider, optionalDraftProviderCopy, type CloudProvider, type MailDraftEngine } from "./cloud-mail-draft-copy";
import { mailDraftTabCopy } from "./MailDraftEditorialSettings";
import { Link, useLocation, useSearch } from "wouter";
import { Inbox, Send, PenLine, RefreshCw, Sparkles } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { mailCopy } from "./mailCopy";
import LocalMailboxContextPanel from "./LocalMailboxContextPanel";
import { MailboxContacts, contactCopy } from "./MailboxContacts";
import { attachmentCopy, attachmentIssueMessage, encodeMailFiles, MailboxAttachmentList, MailboxAttachmentPicker } from "./MailboxAttachments";
import { attachmentErrorCode, type AttachmentIssue } from "@shared/mailboxAttachments";

const field = "input w-full border-paper/20 bg-ink text-paper";
const plain = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const primary = "btn btn--sm btn--primary disabled:opacity-40";
const card = "min-w-0 rounded-xl border border-paper/15 bg-steel p-4 sm:p-6";
type Account = "info" | "contact" | "resend";
type Folder = "inbox" | "sent";
type Draft = { to:string; subject:string; body:string; nonce:string; messageId?:string; withSignature:boolean; signatureText:string; files:File[] };

export default function AdminMailbox() {
  const {user} = useAuth();
  const owner = user?.role === "admin" ? user.id : undefined;
  return <MailboxOffice key={owner ?? "no-admin"} owner={owner} />;
}

function MailboxOffice({ owner }: { owner: string | undefined }) {
  const {locale,t} = useI18n();
  const c = mailCopy[locale];
  const u = mailboxUi[locale];
  const attachmentsText = attachmentCopy(locale);
  const [encodingFiles,setEncodingFiles] = useState(false);
  const [attachmentError,setAttachmentError] = useState(false);
  const [attachmentSelectionIssue,setAttachmentSelectionIssue] = useState<AttachmentIssue>();
  const preparingFiles = useRef(false);
  const cloud = cloudDraftCopy[locale];
  const [location, navigate] = useLocation();
  const search = useSearch();
  const contacts = new URLSearchParams(search).get("tab") === "contacts";
  const status = trpc.mailbox.status.useQuery(undefined, {enabled:!contacts});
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
    {enabled:!!ready && !contacts,retry:false,refetchInterval:60000,gcTime:0});
  const selected = list.data?.data.find(m=>m.id===id);
  const read = trpc.mailbox.read.useQuery({account,folder,id},
    {enabled:!contacts && !!selected && !selected.logOnly,retry:false,gcTime:0});
  const [filter, setFilter] = useState("");
  const [signatureOpen, setSignatureOpen] = useState(false);
  const signatureId = useId();
  const signatureTrigger = useRef<HTMLButtonElement>(null);
  const signatureOpener = useRef<HTMLButtonElement>(null);
  const signature = useMailboxSignature(contacts || remote ? undefined : owner, account === "contact" ? "contact" : "info");
  function openSignature(opener: HTMLButtonElement) {
    signatureOpener.current = opener;
    if (signatureOpen) document.getElementById(signatureId + "-title")?.focus();
    else setSignatureOpen(true);
  }
  function closeSignature() {
    setSignatureOpen(false);
    const opener = signatureOpener.current;
    if (opener?.isConnected) opener.focus();
    else signatureTrigger.current?.focus();
  }
  const [notes, setNotes] = useState("");
  const [draftEngine, setDraftEngine] = useState<MailDraftEngine>();
  const [externalConsent, setExternalConsent] = useState(false);
  const lang = locale === "fr" ? "fr" : "en";
  const browserCheck = useQuery({queryKey:["mailBrowserAI",lang], queryFn:()=>localAvailability(lang), enabled:!contacts});
  const aiStatus = trpc.integrations.localMailDraftStatus.useQuery(undefined, {enabled:!contacts});
  const serverAI = trpc.integrations.localMailDraft.useMutation({retry:false,gcTime:0});
  const browserAI = useMutation({retry:false,gcTime:0,mutationFn:async (text:string)=>({subject:"",body:await localReply(text,lang)})});
  const externalStatus = trpc.integrations.cloudMailDraftStatus.useQuery(undefined, {enabled:!contacts});
  const externalAI = trpc.integrations.cloudMailDraft.useMutation({retry:false,gcTime:0});
  const engine = draftEngine ?? (aiStatus.data?.configured ? "server" : "browser");
  const externalProvider = isCloudProvider(engine) ? engine : undefined;
  const external = externalProvider ? cloudProviders[externalProvider] : undefined;
  const ai = externalProvider ? externalAI : engine === "browser" ? browserAI : serverAI;
  const canUseBrowser = !!browserCheck.data && browserCheck.data !== "unavailable";
  const canSuggest = externalProvider ? !!externalStatus.data?.[externalProvider]
    : engine === "browser" ? canUseBrowser : !!aiStatus.data?.configured;
  const draftBusy = serverAI.isPending || browserAI.isPending || externalAI.isPending;
  // Persisted preference changes never rewrite the suffix of an existing draft.
  const bodyToSend = draft ? signedBody(draft.body,draft.withSignature ? draft.signatureText : "") : "";
  const normalized = filter.trim().toLocaleLowerCase(locale);
  const visible = list.data?.data.filter(m => !normalized ||
    [m.subject,m.from,m.to?.join(" ")].some(text=>text?.toLocaleLowerCase(locale).includes(normalized)));
  function resetSuggestion() {
    setNotes(""); setExternalConsent(false); browserAI.reset(); serverAI.reset(); externalAI.reset();
  }
  const utils = trpc.useUtils();
  const send = trpc.mailbox.send.useMutation({retry:false,gcTime:0,onSuccess:()=>{
    edit(undefined); setAttachmentSelectionIssue(undefined); setDraftEngine(undefined); resetSuggestion(); select(""); setPages([]); setFolder("sent");
    notify("Postfix · "+c.queued);
    void utils.mailbox.list.invalidate();
    void utils.mailbox.contactsList.invalidate();
  }});
  const busy = send.isPending || encodingFiles;
  const proxyResponse = send.error instanceof TRPCClientError ? send.error.meta?.response : undefined;
  const rejectedSize = send.error?.data?.httpStatus===413 || (proxyResponse instanceof Response && proxyResponse.status===413);
  const rejectedAttachment = attachmentErrorCode(send.error?.message) ?? (rejectedSize ? "ATTACHMENT_GATEWAY_LIMIT" : undefined);
  function leave() {
    if (busy || (draft && !window.confirm(c.discard))) return false;
    edit(undefined); setAttachmentError(false); setAttachmentSelectionIssue(undefined); setDraftEngine(undefined); resetSuggestion(); send.reset(); select(""); notify("");
    return true;
  }
  function compose(reply:boolean, body = "") {
    if (!leave()) return;
    const subject = selected?.subject || "";
    edit({to:reply ? read.data?.reply || "" : "",subject:reply ? (/^re:/i.test(subject)?subject:"Re: "+subject) : "",
      body,nonce:crypto.randomUUID(),messageId:reply?read.data?.messageId:undefined,
      withSignature:!!signature.current.text,signatureText:signature.current.text,files:[]});
  }
  function update(value:Partial<Draft>) {
    if (draft) edit({...draft,...value,nonce:crypto.randomUUID()});
    send.reset();
  }
  async function submitDraft() {
    if (!draft || remote || busy || preparingFiles.current || attachmentSelectionIssue || bodyToSend.length > 50000) return;
    preparingFiles.current = true;
    setAttachmentError(false);
    setEncodingFiles(true);
    try {
      const attachments = draft.files.length ? await encodeMailFiles(draft.files) : undefined;
      send.mutate({account,to:draft.to,subject:draft.subject,body:bodyToSend,nonce:draft.nonce,
        messageId:draft.messageId,attachments});
    } catch {setAttachmentError(true);}
    finally {preparingFiles.current=false;setEncodingFiles(false);}
  }
  function changeScope() { setFilter(""); setPages([]); }
  function showContacts(value:boolean) {
    if (value === contacts || (value && !leave())) return;
    const params = new URLSearchParams(search);
    if (value) { setSignatureOpen(false); params.set("tab","contacts"); }
    else params.delete("tab");
    navigate(location + (params.size ? "?" + params.toString() : ""));
  }
  return <AdminShell>
    {!contacts && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper/15 bg-steel p-4 sm:p-5">
      <p className="text-sm text-paper/70">{u.intro}</p>
      <select className={field+" sm:w-auto"} aria-label={t("adm.mailbox")} value={account}
        onChange={e=>{if(leave()){setSignatureOpen(false);choose(e.target.value as Account);changeScope()}}}>
        <option value="info">info@semelsavunma.com.tr</option>
        <option value="contact">contact@semelsavunma.com.tr</option>
        {status.data?.configured && <option value="resend">Resend</option>}
      </select>
      <div className="flex flex-wrap items-center gap-2">
        {!remote && owner && <button ref={signatureTrigger} type="button" className={plain} aria-expanded={signatureOpen}
          aria-controls={signatureId} onClick={event=>signatureOpen ? closeSignature() : openSignature(event.currentTarget)}>{signatureCopy[locale][0]}</button>}
        <button className={primary} disabled={!ready || busy || remote} onClick={()=>compose(false)}><PenLine size={16}/>{c.write}</button>
      </div>
    </div>}
    <div className="mb-4 flex flex-wrap gap-2">
      <button type="button" className={contacts?plain:primary} aria-pressed={!contacts}
        onClick={()=>showContacts(false)}>{t("adm.mailbox")}</button>
      <button type="button" className={contacts?primary:plain} aria-pressed={contacts}
        onClick={()=>showContacts(true)}>{contactCopy[locale].title}</button>
    </div>
    {contacts ? <MailboxContacts /> : <>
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
    {!remote && owner && <MailboxSignatureEditor key={account} controller={signature} id={signatureId} open={signatureOpen}
      address={from ?? ""} disabled={busy} close={closeSignature} />}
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
        void submitDraft();
      }}>
        <h3 className="font-display text-xl">{draft.messageId?c.reply:c.write}</h3><p className="break-all text-sm text-paper/70">{from}</p>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block">{c.to}<input type="email" required className={field} value={draft.to} onChange={e=>update({to:e.target.value})}/></label>
          <label className="block">{c.subject}<input required maxLength={500} className={field} value={draft.subject} onChange={e=>update({subject:e.target.value})}/></label>
          <details className="rounded border border-paper/15 p-3">
            <summary className="cursor-pointer text-brand-soft">{u.draftHelp}</summary>
            <p className="my-2 text-sm text-paper/70">{u.notesHelp}{" "}
              <Link className="text-brand-soft underline" href="/admin/integrations?tab=ai-api">{mailDraftTabCopy(locale).tab}</Link>
            </p>
            <label className="my-2 block text-sm">{cloud.engine}
              <select className={field} value={engine} disabled={draftBusy} onChange={e=>{
                const value=e.currentTarget.value;
                if (value==="server" || value==="browser" || isCloudProvider(value)) {
                  setDraftEngine(value); resetSuggestion();
                }
              }}>
                <option value="browser" disabled={!canUseBrowser}>{cloud.browser}</option>
                <option value="server" disabled={!aiStatus.data?.configured}>{cloud.local}</option>
                {(Object.keys(cloudProviders) as CloudProvider[]).map(key=>
                  <option key={key} value={key} disabled={!externalStatus.data?.[key]}>{cloudProviders[key].label}</option>)}
              </select>
            </label>
            {external && <p className="my-2 text-sm text-amber-200">{cloud.rule}{" "}
              <a className="underline" href={external.privacy} target="_blank" rel="noopener noreferrer">{cloud.terms}</a>
            </p>}
            {!canSuggest ? <p className="my-2 text-sm text-paper/75">{c.unsupported}
            </p> : <label className="my-2 block text-sm">{u.notes}
              <textarea className={field+" min-h-24"} dir="auto" maxLength={2000} value={notes}
                disabled={draftBusy} autoComplete="off"
                onPaste={external ? e=>e.preventDefault() : undefined}
                onDrop={external ? e=>e.preventDefault() : undefined}
                onChange={e=>{
                  browserAI.reset(); serverAI.reset(); externalAI.reset();
                  setExternalConsent(false); setNotes(e.target.value);
                }}/>
            </label>}
            {external && canSuggest && <label className="my-2 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={externalConsent} disabled={draftBusy}
                onChange={e=>setExternalConsent(e.currentTarget.checked)}/>
              <span>{cloud.consent} {external.label}.</span>
            </label>}
            <button type="button" className={plain}
              disabled={!canSuggest || !notes.trim() || draftBusy || (!!external && !externalConsent)}
              onClick={()=>{
                if (externalProvider) {
                  if (!externalConsent) return;
                  setExternalConsent(false);
                  externalAI.mutate({notes,locale,provider:externalProvider,externalConsent:true});
                } else if (engine==="browser") browserAI.mutate(notes);
                else serverAI.mutate({notes,locale});
              }}>
              <Sparkles size={15}/>{ai.isPending?t("adm.loading"):u.draftHelp}</button>
            {ai.error && <p role="alert" className="text-amber-200">{external ? (
              externalAI.error?.data?.code === "TOO_MANY_REQUESTS" ? optionalDraftProviderCopy[locale].quota
                : externalProvider === "ibm" && externalAI.error?.data?.code === "PRECONDITION_FAILED"
                  ? optionalDraftProviderCopy[locale].plan : cloud.failed
            ) : c.error}</p>}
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
          {owner && <MailboxSignatureForDraft selected={draft.withSignature} snapshot={draft.signatureText}
            current={signature.current.text} bodyToSend={bodyToSend}
            toggle={withSignature=>update({withSignature,signatureText:draft.signatureText || signature.current.text})}
            useLatest={()=>update({withSignature:true,signatureText:signature.current.text})}
            manage={openSignature} />}
          <MailboxAttachmentPicker files={draft.files} issue={attachmentSelectionIssue}
            onIssue={issue=>{setAttachmentSelectionIssue(issue);setAttachmentError(false);send.reset();}}
            change={files=>{setAttachmentError(false);update({files});}} />
        </fieldset>
        {bodyToSend.length > 50000 && <p role="alert" className="text-amber-200">{u.tooLong}</p>}
        {encodingFiles && <p role="status" className="text-sm text-paper/75">{attachmentsText.preparing}</p>}
        {rejectedAttachment ? <p role="alert" className="text-amber-200">{attachmentIssueMessage(locale,rejectedAttachment)}</p>
          : attachmentError ? <p role="alert" className="text-amber-200">{attachmentsText.invalid}</p>
            : send.error && <p role="alert">{attachmentsText.unknown}</p>}
        <button type="submit" className={primary} disabled={busy || !!attachmentSelectionIssue || bodyToSend.length > 50000 || !draft.body.trim() || !draft.subject.trim()}>{send.isPending?t("adm.loading"):c.send}</button>
        <button type="button" className={plain} disabled={busy} onClick={leave}>{c.close}</button>
      </form> : selected ? <article className={card+" space-y-4 [overflow-wrap:anywhere]"}>
        <h3 className="text-xl font-semibold" dir="auto">{selected.subject || "—"}</h3>
        <p className="text-sm text-paper/75" dir="auto">{selected.from} → {selected.to?.join(", ")}</p>
        <time className="block text-xs text-paper/65">{new Date(selected.created_at).toLocaleString(locale)}</time>
        {selected.logOnly && <p>{c.log}</p>}
        {read.isLoading && <p>{t("adm.loading")}</p>}
        {read.isError && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-amber-200">
          <span>{c.error}</span><button type="button" className={plain} disabled={read.isFetching} onClick={()=>void read.refetch()}>{c.refresh}</button>
        </div>}
        {read.data && <><div dir="auto" className="whitespace-pre-wrap border-t border-paper/15 pt-4">{read.data.body || "—"}</div>
          {folder==="inbox" && !remote && <button className={primary} onClick={()=>compose(true)}>{c.reply}</button>}
          {!remote && <MailboxAttachmentList key={account+"/"+folder+"/"+id} items={read.data.attachments}
            limited={read.data.attachmentsLimited} account={account} folder={folder} id={id} />}
          {!remote && <LocalMailboxContextPanel key={account+"/"+folder+"/"+id+"/"+locale} body={read.data.body}
            onReply={folder==="inbox" ? body=>compose(true,body) : undefined}/>}</>}
      </article> : <div className={card+" text-sm text-paper/60"}>{c.pick}</div>}
    </div>
    </>}
  </AdminShell>;
}
