import { useEffect, useId, useRef, useState } from "react";
import { PencilLine } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { DICTIONARIES, LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";
import {
  adminLabelLimit, cleanAdminLabel, editableAdminLabels, getAdminLabelOverride, type EditableAdminLabel,
} from "@shared/admin-interface-labels";
import { labelEditorCopy } from "./admin-interface-label-editor-copy";

export const TERMINOLOGY_EDITOR_ID = "admin-terminology-editor";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300";
const field = `mt-1 min-h-11 w-full min-w-0 rounded-lg border border-paper/25 bg-ink px-3 text-sm text-paper ${focus}`;
const action = `min-h-11 rounded-lg border border-paper/25 bg-ink px-3 text-sm font-medium text-paper disabled:opacity-45 ${focus}`;
const primary = `min-h-11 rounded-lg bg-sky-200 px-3 text-sm font-semibold text-[#10243e] disabled:opacity-45 ${focus}`;
type Feedback = "saved" | "restored" | "error" | "conflict";
function isConflict(error: unknown) {
  if (!error || typeof error !== "object" || !("data" in error)) return false;
  const data = error.data;
  return !!data && typeof data === "object" && "code" in data && data.code === "CONFLICT";
}

export default function AdminInterfaceLabelsEditor() {
  const { locale } = useI18n();
  const labels = labelEditorCopy[locale];
  const headingId = useId();
  const hintId = useId();
  const [language, setLanguage] = useState<Locale>(locale);
  const [key, setKey] = useState<EditableAdminLabel>("adm.navContent");
  const [draft, setDraft] = useState<{ text: string; revision: string | null } | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<{ revision: string } | null>(null);
  const restoreConfirm = useRef<HTMLButtonElement>(null);
  const restoreTrigger = useRef<HTMLButtonElement>(null);
  const editField = useRef<HTMLInputElement>(null);
  const shouldRestoreFocus = useRef(false);
  useEffect(() => {
    if (confirmRestore) restoreConfirm.current?.focus();
    else if (shouldRestoreFocus.current) {
      (restoreTrigger.current ?? editField.current)?.focus();
      shouldRestoreFocus.current = false;
    }
  }, [confirmRestore]);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const selected = LOCALE_META[language];
  const baseline = DICTIONARIES[language][key];
  const utils = trpc.useUtils();
  const query = trpc.adminInterfaceLabels.labels.useQuery({ locale: language }, { retry: false, staleTime: 30_000 });
  const snapshot = query.isError ? undefined : query.data;
  const custom = getAdminLabelOverride(snapshot?.overrides, key);
  const current = custom ?? baseline;
  const preview = draft ? cleanAdminLabel(draft.text) : current;
  const allowed = snapshot?.canEdit === true;
  const locked = pending || !!draft || !!confirmRestore;
  const canSave = allowed && draft !== null && !!preview && preview !== current && preview !== baseline &&
    draft.revision === snapshot?.revision;
  const stale = draft !== null && snapshot !== undefined && draft.revision !== snapshot.revision;

  async function commit(change: "save" | "restore") {
    if (pending || !allowed) return;
    if (change === "save" ? !canSave : !confirmRestore || !custom) return;
    setPending(true);
    setFeedback(null);
    try {
      const result = change === "save"
        ? await utils.client.adminInterfaceLabels.save.mutate({ locale: language, key, revision: draft!.revision, value: preview! })
        : await utils.client.adminInterfaceLabels.restore.mutate({ locale: language, key, revision: confirmRestore!.revision });
      // Both desktop/mobile menu instances and the page title read the same scoped cache key.
      utils.adminInterfaceLabels.labels.setData({ locale: language }, result);
      setDraft(null);
      if (change === "restore") shouldRestoreFocus.current = true;
      setConfirmRestore(null);
      setFeedback(change === "save" ? "saved" : "restored");
    } catch (error) {
      const changed = isConflict(error);
      setFeedback(changed ? "conflict" : "error");
      if (change === "restore") shouldRestoreFocus.current = true;
      setConfirmRestore(null);
      if (changed) void query.refetch().catch(() => {});
    } finally { setPending(false); }
  }

  return <section id={TERMINOLOGY_EDITOR_ID} tabIndex={-1} aria-labelledby={headingId}
    className={`min-w-0 scroll-mt-24 rounded-xl border border-sky-300/40 bg-steel p-4 text-paper sm:p-5 ${focus}`}>
    <h2 id={headingId} className="flex items-start gap-2 text-lg font-semibold">
      <PencilLine size={18} aria-hidden="true" className="mt-1 shrink-0 text-sky-200" />{labels.title}
    </h2>
    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-paper/80">{labels.scope}</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="min-w-0 text-sm font-semibold">
        {labels.language}
        <select className={field} value={language} disabled={locked} onChange={event => {
          const target = LOCALES.find(value => value === event.target.value);
          if (target) { setLanguage(target); setFeedback(null); }
        }}>
          {LOCALES.map(language => <option key={language} value={language} lang={LOCALE_META[language].htmlLang}>{LOCALE_META[language].label}</option>)}
        </select>
      </label>
      <label className="min-w-0 text-sm font-semibold">
        {labels.label}
        <select className={field} value={key} disabled={locked} onChange={event => {
          const target = editableAdminLabels.find(value => value === event.target.value);
          if (target) { setKey(target); setFeedback(null); }
        }}>
          {editableAdminLabels.map(option => <option key={option} value={option} lang={selected.htmlLang}>
            {DICTIONARIES[language][option]}{getAdminLabelOverride(snapshot?.overrides, option) ? " · " + labels.customized : ""}
          </option>)}
        </select>
      </label>
    </div>
    {query.isError ? <div className="mt-4 flex flex-wrap gap-2">
      <p role="alert" className="w-full text-sm text-amber-200">{labels.failure}</p>
      <button type="button" className={action} onClick={() => void query.refetch()}>{labels.retry}</button>
    </div> : !snapshot ? <p role="status" className="mt-4 text-sm text-paper/75">{labels.loading}</p>
      : <>
        {!allowed && <p className="mt-4 rounded-lg border border-paper/15 px-3 py-2 text-sm text-paper/80">{labels.readonly}</p>}
        {Object.keys(snapshot.overrides).length === 0 && <p className="mt-3 text-xs text-paper/75">{labels.none}</p>}
        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-paper/15 bg-ink p-3">
            <dt className="text-xs font-semibold text-paper/80">{labels.baseline}</dt>
            <dd className="mt-1 break-words"><bdi lang={selected.htmlLang} dir={selected.dir}>{baseline}</bdi></dd>
          </div>
          <div className="min-w-0 rounded-lg border border-paper/15 bg-ink p-3">
            <dt className="text-xs font-semibold text-paper/80">{labels.active} · <span className={custom ? "text-sky-200" : ""}>{custom ? labels.customized : labels.default}</span></dt>
            <dd className="mt-1 break-words"><bdi lang={selected.htmlLang} dir={selected.dir}>{current}</bdi></dd>
          </div>
        </dl>
        {allowed && <form className="mt-4 space-y-3" onSubmit={event => { event.preventDefault(); void commit("save"); }}>
          <label className="block text-sm font-semibold">
            {labels.draft}
            <input ref={editField} type="text" className={field} lang={selected.htmlLang} dir="auto" value={draft?.text ?? current} maxLength={adminLabelLimit * 3}
              aria-describedby={hintId} aria-invalid={draft !== null && !preview} disabled={pending || !!confirmRestore}
              onChange={event => {
                const text = event.target.value;
                setDraft(previous => text === current ? null : { text, revision: previous ? previous.revision : snapshot.revision });
                setFeedback(null);
              }} />
          </label>
          <p id={hintId} className="text-xs text-paper/75">{labels.hint}</p>
          <div className="min-w-0 rounded-lg border border-sky-300/30 bg-sky-400/10 p-3">
            <p className="text-xs font-semibold text-sky-200">{labels.preview}</p>
            <p className="mt-1 break-words">{preview ? <bdi lang={selected.htmlLang} dir={selected.dir}>{preview}</bdi> : labels.empty}</p>
          </div>
          {(stale || feedback === "conflict") && <p role="alert" className="text-sm text-amber-200">{labels.conflict}</p>}
          {!stale && feedback && feedback !== "conflict" && <p role="status" className="text-sm text-paper/80">{labels[feedback]}</p>}
          {confirmRestore ? <div role="group" aria-label={labels.resetQuestion} className="space-y-2 rounded-lg border border-amber-300/35 p-3">
            <p role="status" className="text-sm text-amber-100">{labels.resetQuestion}</p>
            <div className="flex flex-wrap gap-2">
              <button ref={restoreConfirm} type="button" disabled={pending} className={primary} onClick={() => void commit("restore")}>{labels.resetConfirm}</button>
              <button type="button" disabled={pending} className={action} onClick={() => { shouldRestoreFocus.current = true; setConfirmRestore(null); }}>{labels.back}</button>
            </div>
          </div> : <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={!canSave || pending} className={primary}>{labels.save}</button>
            {draft && <button type="button" disabled={pending} className={action} onClick={() => {
              setDraft(null); setFeedback(null);
            }}>{labels.cancel}</button>}
            {custom && snapshot.revision && <button ref={restoreTrigger} type="button" disabled={pending || (!!draft && preview !== baseline)} className={action} onClick={() => {
              setDraft(null); setConfirmRestore({ revision: snapshot.revision! }); setFeedback(null);
            }}>{labels.reset}</button>}
          </div>}
        </form>}
      </>}
  </section>;
}
