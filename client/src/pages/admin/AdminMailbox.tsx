import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { localAvailability, localReply } from "./browserMailAI";
import { applyMailTemplate, forwardAttachmentState, forwardBlockReason, forwardCopy, forwardedMessage, forwardSubject, mailboxUi, signedBody, type ForwardableAttachment, type MailboxForwardCopy } from "./mailbox-compose";
import { communicationModels, getCommunicationTemplate } from "@shared/admin-communication";
import { MailboxSignatureEditor, MailboxSignatureForDraft, signatureCopy, useMailboxSignature } from "./MailboxSignature";
import { cloudDraftCopy, cloudProviders, isCloudProvider, optionalDraftProviderCopy, type CloudProvider, type MailDraftEngine } from "./cloud-mail-draft-copy";
import { draftLanguages, mailDraftTabCopy } from "./MailDraftEditorialSettings";
import { Link, useSearch } from "wouter";
import { Inbox, Send, PenLine, RefreshCw, Sparkles } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { CommunicationFrame } from "./CommunicationFrame";
import { mailCopy } from "./mailCopy";
import { MailboxBackButton, MailboxIssue, mailboxNavigationCopy, mailboxPane, type MailboxPane } from "./MailboxNavigation";
import LocalMailboxContextPanel from "./LocalMailboxContextPanel";
import { filterMailboxPage, MailboxPageFilter } from "./MailboxPageFilter";
import { MailboxContacts } from "./MailboxContacts";
import { WebmailLauncher } from "./WebmailLauncher";
import { attachmentCopy, attachmentIssueMessage, encodeMailFiles, MailboxAttachmentList, MailboxAttachmentPicker } from "./MailboxAttachments";
import { attachmentErrorCode, attachmentIssueForFiles, type AttachmentIssue } from "@shared/mailboxAttachments";

const field = "input w-full border-paper/20 bg-ink text-paper";
const plain = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const primary = "btn btn--sm btn--primary disabled:opacity-40";
const card = "min-w-0 rounded-xl border border-paper/15 bg-steel p-3 sm:p-4";
type Account = "info" | "contact" | "resend";
type Folder = "inbox" | "sent";
type ForwardSource = { attachments: ForwardableAttachment[]; limited: boolean };
type Draft = { forwardSource?:ForwardSource; to:string; subject:string; body:string; nonce:string; messageId?:string; withSignature:boolean; signatureText:string; files:File[]; sourceId?:string; forwarded?:{index:number; file:File}[] };

const actionStripCopy = {
  fr: { label: "Actions rapides", draft: "Brouillon en cours", sends: "Envois & erreurs", reminders: "Rappels", reviews: "Invitations aux avis", newsletter: "Newsletter" },
  en: { label: "Quick actions", draft: "Draft in progress", sends: "Sends & errors", reminders: "Reminders", reviews: "Review invitations", newsletter: "Newsletter" },
  tr: { label: "Hızlı işlemler", draft: "Açık taslak", sends: "Gönderimler ve hatalar", reminders: "Hatırlatıcılar", reviews: "Yorum davetleri", newsletter: "Bülten" },
  ar: { label: "إجراءات سريعة", draft: "مسودة قيد التحرير", sends: "الإرسالات والأخطاء", reminders: "التذكيرات", reviews: "دعوات التقييم", newsletter: "النشرة" },
  ru: { label: "Быстрые действия", draft: "Открытый черновик", sends: "Отправки и ошибки", reminders: "Напоминания", reviews: "Приглашения к отзывам", newsletter: "Рассылка" },
  uk: { label: "Швидкі дії", draft: "Відкрита чернетка", sends: "Надсилання й помилки", reminders: "Нагадування", reviews: "Запрошення до відгуків", newsletter: "Розсилка" },
} as const;

function MailboxActionStrip({ locale, hasDraft, disabled, onResume }: {
  locale: keyof typeof actionStripCopy;
  hasDraft: boolean;
  disabled: boolean;
  onResume: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const c = actionStripCopy[locale];
  const chip = "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-paper/15 bg-paper/[0.04] px-2.5 py-1 text-xs text-paper/75 transition-colors hover:border-brand/40 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";
  return (
    <nav aria-label={c.label} className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
      {hasDraft && (
        <button type="button" disabled={disabled} onClick={onResume}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-brand/45 bg-brand/15 px-2.5 py-1 text-xs font-medium text-brand-soft hover:bg-brand/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft disabled:opacity-40">
          <PenLine size={12} aria-hidden="true" />{c.draft}
        </button>
      )}
      <Link className={chip} href="/admin/communication?tab=workflow&panel=history">{c.sends}</Link>
      <Link className={chip} href="/admin/communication?tab=workflow&panel=plans">{c.reminders}</Link>
      <Link className={chip} href="/admin/communication?tab=channels&panel=reviews">{c.reviews}</Link>
      <Link className={chip} href="/admin/communication?tab=channels&panel=newsletter">{c.newsletter}</Link>
    </nav>
  );
}


function MailReadingBody({body}:{body:string|null|undefined}) {
  if(!body?.trim()) return <p className="text-paper/65">—</p>;
  const pattern=/https?:\/\/[^\s<>"']+|[a-z0-9.!#$%&'*+/=?^_{}~-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
  const parts:import("react").ReactNode[]=[];
  let last=0;
  for(const match of body.matchAll(pattern)) {
    const start=match.index??0, raw=match[0], label=raw.replace(/[.,;:!?\)\]]+$/g,"");
    if(!label) continue;
    if(start>last) parts.push(body.slice(last,start));
    const href=/^https?:\/\//i.test(label)?label:"mailto:"+label;
    parts.push(<a key={start} href={href} target={href.startsWith("http")?"_blank":undefined}
      rel={href.startsWith("http")?"noopener noreferrer":undefined}
      className="break-all text-brand-soft underline decoration-brand-soft/60 underline-offset-2">{label}</a>);
    last=start+label.length;
  }
  if(last<body.length) parts.push(body.slice(last));
  return <div dir="auto" className="rounded-xl border border-paper/15 bg-ink/45 p-4 text-[0.95rem] leading-7 text-paper sm:p-6">
    <div className="mx-auto max-w-3xl whitespace-pre-wrap [overflow-wrap:anywhere]">{parts}</div>
  </div>;
}
export default function AdminMailbox({ embedded = false }: { embedded?: boolean } = {}) {
  const {user} = useAuth();
  const owner = user?.role === "admin" ? user.id : undefined;
  return <MailboxOffice key={owner ?? "no-admin"} owner={owner} embedded={embedded} />;
}

function MailboxOffice({ owner, embedded }: { owner: string | undefined; embedded: boolean }) {
  const {locale,t} = useI18n();
  const c = mailCopy[locale];
  const u = mailboxUi[locale];
  const nav = mailboxNavigationCopy[locale];
  const attachmentsText = attachmentCopy(locale);
  const [encodingFiles,setEncodingFiles] = useState(false);
  const [attachmentError,setAttachmentError] = useState(false);
  const [attachmentSelectionIssue,setAttachmentSelectionIssue] = useState<AttachmentIssue>();
  const preparingFiles = useRef(false);
  // Dernier brouillon connu : une piece jointe reprise est ajoutee a partir de
  // cet etat, jamais d'une capture perimee du rendu.
  const draftRef = useRef<Draft | undefined>(undefined);
  const cloud = cloudDraftCopy[locale];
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
  const [pane,setPane] = useState<MailboxPane>("list");
  const [draft,edit] = useState<Draft>();
  draftRef.current = draft;
  const [notice,notify] = useState("");
  const list = trpc.mailbox.list.useQuery({account,folder,after:pages.at(-1)},
    {enabled:!!ready && !contacts,retry:false,refetchInterval:60000,gcTime:0});
  // Reading uses a snapshot of the selected summary. A background refresh
  // can displace that row from this page without closing the reader.
  const [selected,select] = useState<NonNullable<typeof list.data>["data"][number]>();
  const id = selected?.id ?? "";
  const view = mailboxPane(pane, !!selected, !!draft);
  const focusNext = useRef<"list" | "work" | undefined>(undefined);
  const focusReturn = useRef<HTMLElement | undefined>(undefined);
  const listTitle = useRef<HTMLHeadingElement>(null);
  const workTitle = useRef<HTMLHeadingElement>(null);
  const listId = useId();
  const workId = useId();
  useEffect(() => {
    if (contacts) return;
    const next = focusNext.current;
    const activated = next === "work" && view !== "list";
    const returned = next === "list" && view === "list";
    if (!activated && !returned) return;
    focusNext.current = undefined;
    if (activated) workTitle.current?.focus();
    else {
      const target = focusReturn.current;
      if (target?.isConnected && target.getClientRects().length) target.focus();
      else listTitle.current?.focus();
      focusReturn.current = undefined;
    }
  }, [contacts, view, id]);
  const read = trpc.mailbox.read.useQuery({account,folder,id},
    {enabled:!contacts && view==="reader" && !!selected && !selected.logOnly,retry:false,gcTime:0});
  const [filter, setFilter] = useState("");
  // L’éditeur ouvert appartient à une seule identité : changer de boîte ou
  // revenir à la liste le referme, l’autre boîte n’hérite jamais d’un panneau ouvert.
  const [signatureOpenFor, setSignatureOpenFor] = useState<{ account: Account; open: boolean }>({ account: "info", open: false });
  const signatureOpen = signatureOpenFor.open && signatureOpenFor.account === account;
  const setSignatureOpen = (open: boolean) => setSignatureOpenFor({ account, open });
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
    // Le déclencheur vit dans le composeur ; une fois celui-ci parti (changement
    // de boîte, retour à la liste), le focus revient au bouton de la barre d’outils.
    if (opener?.isConnected) opener.focus();
    else signatureTrigger.current?.focus();
  }
  const [notes, setNotes] = useState("");
  const [draftEngine, setDraftEngine] = useState<MailDraftEngine>();
  const [externalConsent, setExternalConsent] = useState(false);
  const [draftLanguage, setDraftLanguage] = useState<keyof typeof draftLanguages>();
  const lang = (draftLanguage ?? locale) === "fr" ? "fr" : "en";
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
  const page = list.data?.data;
  const visible = page ? filterMailboxPage(page, filter, locale) : undefined;
  // Pieces jointes du message d'origine, relevees avant confirmation : une
  // piece que le lecteur ne peut pas ouvrir est nommee, jamais abandonnee en
  // silence, et rien ne part sans que l'utilisateur l'ait vue. Tant que le
  // message n'est pas relu, on ne conclut pas qu'il n'y a rien a joindre.
  const forwardState = draft?.sourceId
    ? draft.forwardSource
      ? forwardAttachmentState(draft.forwardSource.attachments, draft.forwardSource.limited)
      : { carried: [], unavailable: [], limited: false, pending: true }
    : { carried: [], unavailable: [], limited: false, pending: false };
  const forwardNotice = draft?.sourceId && !forwardState.pending ? forwardBlockReason(forwardState, forwardCopy[locale]) : "";
  const forwardBlocked = !!draft?.sourceId && forwardState.unavailable.length > 0;
  const forwardUnchecked = !!draft?.sourceId && !draft.forwardSource;
  function resetSuggestion() {
    setDraftLanguage(undefined);
    setNotes(""); setExternalConsent(false); browserAI.reset(); serverAI.reset(); externalAI.reset();
  }
  const utils = trpc.useUtils();
  const downloadAttachment = trpc.mailbox.downloadAttachment.useMutation({retry:false,gcTime:0});
  const send = trpc.mailbox.send.useMutation({retry:false,gcTime:0,onSuccess:()=>{
    edit(undefined); setAttachmentSelectionIssue(undefined); setDraftEngine(undefined); resetSuggestion(); select(undefined); setPane("list"); setPages([]); setFolder("sent");
    focusReturn.current = undefined;
    focusNext.current = "list";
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
    edit(undefined); setAttachmentError(false); setAttachmentSelectionIssue(undefined); setDraftEngine(undefined); resetSuggestion(); send.reset(); select(undefined); setPane("list"); notify("");
    return true;
  }
  function compose(mode:"new"|"reply"|"forward", body = "", trigger?: HTMLElement) {
    if (!leave()) return;
    const subject = selected?.subject || "";
    const received = read.data?.body ?? "";
    const reply = mode === "reply";
    const forward = mode === "forward";
    if (trigger) focusReturn.current = trigger;
    setSignatureOpen(false);
    setPane("composer");
    focusNext.current = "work";
    // Le transfert conserve l'objet, l'expediteur, la date et le corps
    // d'origine. Le bloc est construit en texte : aucune balise du message
    // d'origine n'est reprise, et le destinataire reste a saisir.
    const header = forward ? forwardedMessage({
      from: selected?.from ?? "",
      date: selected ? new Date(selected.created_at).toLocaleString(locale) : "",
      subject,
      body: received,
    }, forwardCopy[locale] as MailboxForwardCopy) : "";
    edit({
      to:reply ? read.data?.reply || "" : "",
      subject:reply ? (/^re:/i.test(subject)?subject:"Re: "+subject)
        : forward ? forwardSubject(subject) : "",
      body:forward ? (body ? body+"\n\n"+header : header) : body,
      nonce:crypto.randomUUID(),
      messageId:reply?read.data?.messageId:undefined,
      withSignature:!!signature.current.text,signatureText:signature.current.text,files:[],
      sourceId:forward && selected ? selected.id : undefined,
      // Opening the composer closes the reader. Keep the exact attachment
      // metadata in this draft, independent of the reader's query lifetime.
      forwardSource:forward && read.data
        ? { attachments:read.data.attachments ?? [], limited:!!read.data.attachmentsLimited }
        : undefined,
      forwarded:[],
    });
  }
  function update(value:Partial<Draft>) {
    if (draft) edit({...draft,...value,nonce:crypto.randomUUID()});
    send.reset();
  }
  async function submitDraft() {
    if (!draft || remote || busy || preparingFiles.current || attachmentSelectionIssue || forwardBlocked || forwardUnchecked || bodyToSend.length > 50000) return;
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
  function backToMessages() {
    if (busy) return;
    // Park rather than discard: the existing draft, attachments, signature,
    // validation state and nonce remain intact until a deliberate close.
    select(undefined);
    setSignatureOpen(false);
    focusNext.current = "list";
    setPane("list");
  }
  function openMessage(message: NonNullable<typeof selected>, opener: HTMLElement) {
    if (busy) return;
    focusReturn.current = opener;
    if (view === "reader" && id === message.id) {
      workTitle.current?.focus();
      return;
    }
    focusNext.current = "work";
    setSignatureOpen(false);
    select(message);
    setPane("reader");
  }
  function resumeDraft(opener: HTMLElement) {
    if (busy || !draft) return;
    focusNext.current = "work";
    focusReturn.current = opener;
    select(undefined);
    setPane("composer");
  }
  // Une piece jointe du message d'origine est reprise avec le transfert
  // seulement si elle a ete lue et verifiee. Les autres sont signalees.
  async function attachForwarded(index: number) {
    if (!draft || remote || busy || preparingFiles.current || forwardBlocked || !draft.sourceId) return;
    if (draft.forwarded?.some(source => source.index === index)) return;
    const file = forwardState.carried.find(entry => entry.index === index);
    if (!file || !file.sha256) return;
    const issue = attachmentIssueForFiles([...draft.files, file]);
    if (issue) { setAttachmentSelectionIssue(issue); return; }
    const origin = draft.nonce;
    preparingFiles.current = true;
    setAttachmentError(false);
    setEncodingFiles(true);
    try {
      const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
        downloadAttachment.mutate({account, folder, id: draft.sourceId!, selected: {...file, sha256: file.sha256!}},
          {onSuccess: data => {
            try {
              const binary = atob(data.base64);
              const out = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
              resolve(out.buffer as ArrayBuffer);
            } catch { reject(new Error("attachment unavailable")); }
          }, onError: () => reject(new Error("attachment unavailable"))});
      });
      // Le brouillon n'est modifie que s'il est encore celui qui a demande la
      // piece : on repart de l'etat courant, jamais d'une capture perimee, et
      // un transfert quitte pendant l'attente n'est pas ranime.
      const current = draftRef.current;
      if (!current || current.nonce !== origin) return;
      const picked = new File([bytes], file.name, {type: file.mime as string});
      setAttachmentError(false);
      send.reset();
      setAttachmentSelectionIssue(undefined);
      edit({...current, nonce: crypto.randomUUID(), files: [...current.files, picked],
        forwarded: [...(current.forwarded ?? []), { index: file.index, file: picked }]});
    } catch { setAttachmentError(true); }
    finally { preparingFiles.current = false; setEncodingFiles(false); }
  }
  const showNavigation = contacts || view === "list";
  const toolbar = showNavigation ? "flex" : "hidden lg:flex";
  return <CommunicationFrame embedded={embedded} active={contacts ? "contacts" : "mailbox"}>
    {!contacts && view === "list" && <p className="mb-2 text-xs text-paper/55">{u.intro}</p>}
    {contacts ? <MailboxContacts /> : <>
    <div className={toolbar+" mb-3 flex-wrap items-center gap-2 rounded-lg border border-paper/15 bg-steel p-2.5 text-sm"}>
      <select className={field+" min-w-0 max-w-full py-1.5 sm:w-auto"} aria-label={t("adm.mailbox")} value={account}
        onChange={e=>{if(leave()){setSignatureOpen(false);choose(e.target.value as Account);setFolder("inbox");changeScope()}}}>
        <option value="info">info@semelsavunma.com.tr</option>
        <option value="contact">contact@semelsavunma.com.tr</option>
        {status.data?.configured && <option value="resend">Resend</option>}
      </select>
      <WebmailLauncher locale={locale} resend={!!status.data?.configured} />
      {(["inbox","sent"] as const).map(f=><button key={f} className={folder===f?primary:plain}
        aria-pressed={folder===f} onClick={()=>{
          if (busy || folder === f) return;
          backToMessages(); setFolder(f); changeScope();
        }}>
        {f==="inbox"?<Inbox size={15} aria-hidden="true"/>:<Send size={15} aria-hidden="true"/>}{c[f]}</button>)}
      <button type="button" className={plain} disabled={!ready || list.isFetching} onClick={()=>void list.refetch()}>
        <RefreshCw size={15} aria-hidden="true"/>{c.refresh}
      </button>
      <span className="ms-auto flex flex-wrap items-center gap-2">
        {!remote && owner && <button ref={signatureTrigger} type="button" className={plain} aria-expanded={signatureOpen}
          aria-controls={signatureId} onClick={event=>signatureOpen ? closeSignature() : openSignature(event.currentTarget)}>{signatureCopy[locale][0]}</button>}
        {view !== "composer" && <button type="button" className={primary} disabled={busy || remote || (!draft && !ready)}
          onClick={event=>draft ? resumeDraft(event.currentTarget) : compose("new", "", event.currentTarget)}>
          <PenLine size={15} aria-hidden="true"/>{draft ? nav.resume : c.write}
        </button>}
        <Link className="text-xs text-brand-soft underline" href="/admin/integrations">{t("adm.integrations")}</Link>
      </span>
    </div>
    {!contacts && view === "list" && <MailboxActionStrip locale={locale} hasDraft={!!draft}
      onResume={event => resumeDraft(event.currentTarget)} disabled={busy} />}
    {remote && view === "list" && <p className="mb-3 text-sm text-paper/70">{c.setup}</p>}
    {!remote && <details className={((view === "list") ? "" : "hidden lg:block ")+"mb-4 text-sm text-paper/75"}>
      <summary className="cursor-pointer text-brand-soft">IMAP · Outlook / Thunderbird</summary>
      <p className="my-2">{c.direct}</p>
      <p className="break-words font-mono" dir="ltr">{from} · mail.semelsavunma.com.tr · 993 · SSL/TLS</p>
    </details>}
    {!remote && owner && <MailboxSignatureEditor key={account} controller={signature} id={signatureId} open={signatureOpen}
      address={from ?? ""} disabled={busy} close={closeSignature} />}
    {notice && <p role="status" className="mb-3 text-emerald-300">{notice}</p>}
    {view !== "list" && <MailboxBackButton locale={locale} disabled={busy} onBack={backToMessages}/>}
    {(status.isError || (status.data && !ready)) && <div className="mb-3">
      <MailboxIssue text={remote ? c.setup : c.offline} locale={locale}
        pending={status.isFetching} retry={()=>void status.refetch()} />
    </div>}
    <div className="grid items-start gap-3 text-paper lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section aria-labelledby={listId} className={(view === "list" ? "" : "hidden lg:block ")+"min-w-0 overflow-hidden rounded-xl border border-paper/15 bg-steel"}>
        <header className="border-b border-paper/15 px-3 py-2">
          <h2 tabIndex={-1} ref={listTitle} id={listId} className="font-display text-base font-semibold">{c[folder]}</h2>
        </header>
        {(status.isLoading || list.isLoading) && <p role="status" className="p-5 text-sm">{t("adm.loading")}</p>}
        {list.isError && <div className="px-4 py-3">
          <MailboxIssue text={nav.list} locale={locale} pending={list.isFetching} retry={()=>void list.refetch()}/>
        </div>}
        {!list.isError && list.data?.data.length===0 && <p className="flex items-center gap-2 p-5 text-sm text-paper/65">
          <Inbox size={17} aria-hidden="true"/>{c.empty}
        </p>}
        {!!page?.length && <MailboxPageFilter locale={locale} filter={filter} onFilter={setFilter}
          shown={visible?.length ?? 0} total={page.length} />}
        <ul className="divide-y divide-paper/10 lg:max-h-[65vh] lg:overflow-y-auto">
          {visible?.map(m=><li key={m.id} className="min-w-0">
            <button type="button" disabled={busy} aria-pressed={view==="reader" && id===m.id}
              className="block w-full px-3 py-2 text-start hover:bg-paper/5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-soft aria-pressed:bg-brand/20"
              onClick={event=>openMessage(m, event.currentTarget)}>
              <span className="block truncate text-xs text-paper/65" dir="auto">{folder==="sent"?m.to?.join(", "):m.from}</span>
              <strong className="my-0.5 block truncate text-sm" dir="auto">{m.logOnly?c.log:m.subject || "—"}</strong>
              <span className="text-[0.6875rem] text-paper/60"><time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString(locale)}</time> · {m.last_event || c.inbox}</span>
            </button>
          </li>)}
        </ul>
        {(pages.length>0 || list.data?.has_more) && <div className="flex justify-between gap-2 p-2">
          <button type="button" className={plain} disabled={busy || !pages.length}
            onClick={()=>{select(undefined);setPane("list");setPages(pages.slice(0,-1));}}>{c.prev}</button>
          <button type="button" className={plain} disabled={busy || !list.data?.has_more}
            onClick={()=>{const last=list.data?.data.at(-1);if(last){select(undefined);setPane("list");setPages([...pages,last.id]);}}}>{c.next}</button>
        </div>}
      </section>
      {view === "composer" && draft ? <form aria-labelledby={workId} className={card+" space-y-4"} onSubmit={e=>{
        e.preventDefault();
        void submitDraft();
      }}>
        <h2 tabIndex={-1} ref={workTitle} id={workId} className="font-display text-xl">{draft.messageId?c.reply:c.write}</h2><p className="break-all text-sm text-paper/70">{from}</p>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block">{c.to}<input type="email" required className={field} value={draft.to} onChange={e=>update({to:e.target.value})}/></label>
          <label className="block">{c.subject}<input required maxLength={500} className={field} value={draft.subject} onChange={e=>update({subject:e.target.value})}/></label>
          <label className="block text-sm">{u.insertTemplate}
            <select className={field} value="" disabled={busy} onChange={e=>{
              const model = communicationModels.find(id=>id===e.target.value);
              if (!model) return;
              update(applyMailTemplate({subject:draft.subject,body:draft.body}, getCommunicationTemplate(locale, model)));
            }}>
              <option value="">{u.insertTemplate}</option>
              {communicationModels.map(id=><option key={id} value={id}>{getCommunicationTemplate(locale,id).subject}</option>)}
            </select>
            <span className="mt-1 block text-xs text-paper/60">{u.templateHelp}</span>
          </label>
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
            <label className="my-2 block text-sm">{mailDraftTabCopy(locale).language}
              <select className={field} disabled={draftBusy} value={engine==="browser" ? lang : draftLanguage ?? ""}
                onChange={e=>{
                  const value = e.currentTarget.value;
                  setDraftLanguage(value ? value as keyof typeof draftLanguages : undefined);
                  setExternalConsent(false);
                  browserAI.reset(); serverAI.reset(); externalAI.reset();
                }}>
                {engine!=="browser" && <option value="">{t("adm.integrations")} · {mailDraftTabCopy(locale).tab}</option>}
                {Object.entries(draftLanguages).filter(([key])=>engine!=="browser" || key==="fr" || key==="en")
                  .map(([key,label])=><option key={key} value={key}>{label}</option>)}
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
                  externalAI.mutate({notes,locale,draftLanguage,provider:externalProvider,externalConsent:true});
                } else if (engine==="browser") browserAI.mutate(notes);
                else serverAI.mutate({notes,locale,draftLanguage});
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
          {draft.sourceId && (forwardState.pending || forwardState.carried.length > 0 || forwardState.limited || forwardState.unavailable.length > 0) &&
            <section className="rounded border border-paper/15 px-3 py-2" aria-label={forwardCopy[locale].attachments}>
              <h3 className="text-sm font-semibold">{forwardCopy[locale].attachments}</h3>
              <p className="mt-1 text-xs text-paper/75">{u.forwardAttachmentsHelp}</p>
              {forwardState.pending && <p role="status" className="mt-1 text-xs text-paper/70">{u.forwardPending}</p>}
              {forwardNotice && <p role="alert" className="mt-2 text-sm text-amber-200">{forwardNotice}{" "}
                {forwardBlocked && <span>{forwardCopy[locale].blocked}</span>}</p>}
              {forwardBlocked && <button type="button" className={plain + " mt-2"} disabled={busy} onClick={leave}>{u.forwardCancel}</button>}
              <ul className="mt-1 divide-y divide-paper/15">
                {forwardState.carried.map(file=><li key={file.index} className="flex items-center justify-between gap-2 py-1">
                  <span className="min-w-0 truncate text-sm" dir="ltr">{file.name} · {Math.ceil(file.size/1024)} KiB</span>
                  {draft.forwarded?.some(source => source.index === file.index)
                    ? <span className="text-xs text-paper/70">{attachmentsText.selected}</span>
                    : <button type="button" className={plain} disabled={busy || forwardBlocked}
                        onClick={()=>void attachForwarded(file.index)}>{u.forwardAttach}</button>}
                </li>)}
              </ul>
            </section>}
          <MailboxAttachmentPicker files={draft.files} issue={attachmentSelectionIssue}
            onIssue={issue=>{setAttachmentSelectionIssue(issue);setAttachmentError(false);send.reset();}}
            change={files=>{setAttachmentError(false);update({files,forwarded:draft.forwarded?.filter(source => files.includes(source.file))});}} />
        </fieldset>
        {bodyToSend.length > 50000 && <p role="alert" className="text-amber-200">{u.tooLong}</p>}
        {encodingFiles && <p role="status" className="text-sm text-paper/75">{attachmentsText.preparing}</p>}
        {rejectedAttachment ? <p role="alert" className="text-amber-200">{attachmentIssueMessage(locale,rejectedAttachment)}</p>
          : attachmentError ? <p role="alert" className="text-amber-200">{attachmentsText.invalid}</p>
            : send.error && <p role="alert">{attachmentsText.unknown}</p>}
        <button type="submit" className={primary} disabled={busy || !!attachmentSelectionIssue || forwardBlocked || forwardUnchecked || bodyToSend.length > 50000 || !draft.body.trim() || !draft.subject.trim()}>{send.isPending?t("adm.loading"):c.send}</button>
        <button type="button" className={plain} disabled={busy}
          onClick={()=>{if(leave()) focusNext.current="list";}}>{c.close}</button>
      </form> : view === "reader" && selected ? <article aria-labelledby={workId} className={card+" space-y-4 [overflow-wrap:anywhere]"}>
        <h2 tabIndex={-1} ref={workTitle} id={workId} className="text-xl font-semibold" dir="auto">{selected.subject || "—"}</h2>
        <p className="text-sm text-paper/75" dir="auto">{selected.from} → {selected.to?.join(", ")}</p>
        <time className="block text-xs text-paper/65">{new Date(selected.created_at).toLocaleString(locale)}</time>
        {selected.logOnly && <p>{c.log}</p>}
        {read.isLoading && <p role="status">{t("adm.loading")}</p>}
        {read.isError && <MailboxIssue text={nav.read} locale={locale}
          pending={read.isFetching} retry={()=>void read.refetch()} />}
        {!read.isError && read.data && <><MailReadingBody body={read.data.body}/>
          {folder==="inbox" && !remote && <div className="flex flex-wrap gap-2">
            <button className={primary} onClick={()=>compose("reply")}>{c.reply}</button>
            <button className={plain} onClick={()=>compose("forward")}>{c.forward}</button>
          </div>}
          {!remote && <MailboxAttachmentList key={account+"/"+folder+"/"+id} items={read.data.attachments}
            limited={read.data.attachmentsLimited} account={account} folder={folder} id={id} />}
          {!remote && <LocalMailboxContextPanel key={account+"/"+folder+"/"+id+"/"+locale} body={read.data.body}
            onReply={folder==="inbox" ? body=>compose("reply",body) : undefined}/>}</>}
      </article> : <div className={card+" hidden text-sm text-paper/60 lg:block"}>{c.pick}</div>}
    </div>
    </>}
  </CommunicationFrame>;
}
