import { MagnifiedPhoto } from "@/components/MagnifiedPhoto";
import { useMemo, useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";
import { AdminShell } from "../AdminDashboard";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

const MAX_BYTES = 8 * 1024 * 1024;

type MediaRow = {
  contentType?: string | null;
  id: string;
  url: string;
  filename: string;
  folder: string;
  altFr: string | null;
  altEn: string | null;
  altAr: string | null;
  altTr: string | null;
  altRu: string | null;
  altUk: string | null;
};

const cap = (l: Locale) => (l.charAt(0).toUpperCase() + l.slice(1)) as "Fr" | "En" | "Ar" | "Tr" | "Ru" | "Uk";

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

export default function AdminMedia() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.cms.adminMedia.useQuery();
  const fileInput = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<MediaRow | null>(null);
  const [locale, setLocale] = useState<Locale>("fr");
  const [search, setSearch] = useState("");
  const [onlyMissingAlt, setOnlyMissingAlt] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  // « Conformer » : la charte du catalogue est appliquée à l'image téléversée
  // (cadre commun, filigrane, détourage prudent) avant son enregistrement.
  const [conformer, setConformer] = useState(true);

  const upload = trpc.cms.uploadMedia.useMutation();
  const update = trpc.cms.updateMedia.useMutation({
    onSuccess: () => {
      setMsg({ ok: true, text: t("cms.saved") });
      utils.cms.adminMedia.invalidate();
      utils.cms.publicMedia.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });
  const remove = trpc.cms.deleteMedia.useMutation({
    onSuccess: () => {
      setMsg({ ok: true, text: t("cms.mediaDeleted") });
      utils.cms.adminMedia.invalidate();
      utils.cms.publicMedia.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list_ = Array.from(files);
    setMsg(null);
    setUploading(true);
    setProgress({ done: 0, total: list_.length });
    // Un fichier refusé ne doit pas interrompre les suivants : on compte les
    // réussites et les échecs, et on dit les deux à la fin.
    const failed: string[] = [];
    let done = 0;
    try {
      for (const file of list_) {
        if (file.size > MAX_BYTES) {
          failed.push(`${file.name} (8 Mo)`);
          setProgress({ done: ++done, total: list_.length });
          continue;
        }
        try {
          const dataBase64 = await readAsBase64(file);
          await upload.mutateAsync({
            filename: file.name,
            contentType: file.type || "image/jpeg",
            dataBase64,
            folder: "general",
            uniformiser: conformer,
          });
        } catch (e) {
          failed.push(`${file.name}${e instanceof Error ? ` — ${e.message}` : ""}`);
        }
        setProgress({ done: ++done, total: list_.length });
      }
      if (failed.length === 0) {
        setMsg({ ok: true, text: t("cms.uploaded") });
      } else {
        setMsg({
          ok: list_.length > failed.length,
          text: `${list_.length - failed.length}/${list_.length} — ${t("cms.uploaded")} · ${failed.join(", ")}`,
        });
      }
      utils.cms.adminMedia.invalidate();
      utils.cms.publicMedia.invalidate();
    } finally {
      setUploading(false);
      setProgress(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const rows = (list.data ?? []) as MediaRow[];
  const altKey = `alt${cap(locale)}` as keyof MediaRow;

  // Une image sans texte alternatif est invisible pour un lecteur d'écran et
  // pour les moteurs : l'écran les compte et sait les isoler.
  const missingAlt = rows.filter((m) => !(m.altFr ?? "").trim()).length;
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((m) => {
      if (onlyMissingAlt && (m.altFr ?? "").trim()) return false;
      if (!q) return true;
      return m.filename.toLowerCase().includes(q) || m.url.toLowerCase().includes(q) || m.folder.toLowerCase().includes(q);
    });
  }, [rows, search, onlyMissingAlt]);

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("cms.mediaTitle")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/50">{t("cms.mediaHint")}</p>
          {list.isSuccess && (
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
              {rows.length} {t("cms.mediaCount")}
              {missingAlt > 0 && <span className="ms-2 text-amber-200/80">· {missingAlt} {t("cms.mediaAltMissing")}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adm.search")}
            aria-label={t("adm.search")}
            className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
          />
          <button
            type="button"
            onClick={() => setOnlyMissingAlt((v) => !v)}
            aria-pressed={onlyMissingAlt}
            className={cn(
              "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
              onlyMissingAlt ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
            )}
          >
            {t("cms.mediaAltMissing")}
          </button>
        </div>
        <div>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => onFiles(e.target.files)}
            className="hidden"
            id="cms-upload"
          />
          <label
            htmlFor="cms-upload"
            className={cn("btn btn--primary btn--sm cursor-pointer", uploading && "pointer-events-none opacity-50")}
          >
            {uploading
              ? progress
                ? `${t("cms.uploading")} ${progress.done}/${progress.total}`
                : t("cms.uploading")
              : t("cms.upload")}
          </label>
          <label
            htmlFor="cms-conformer"
            className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-paper/70"
            title={t("cms.conformHint")}
          >
            <input
              id="cms-conformer"
              type="checkbox"
              checked={conformer}
              onChange={(e) => setConformer(e.target.checked)}
              className="h-3.5 w-3.5 accent-brand"
            />
            {t("cms.conform")}
          </label>
        </div>
      </div>

      {msg && (
        <p
          className={cn(
            "mb-4 border px-3 py-2 text-sm",
            msg.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-red-200",
          )}
        >
          {msg.text}
        </p>
      )}

      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void list.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {list.isSuccess && visible.length === 0 && (
        <EmptyState
          title={rows.length === 0 ? t("cms.mediaEmpty") : t("cms.mediaNoResults")}
          hint={rows.length === 0 ? t("cms.mediaHint") : t("adm.search")}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((m) => (
          <figure key={m.id} className="border border-paper/15 bg-steel">
            <div className="aspect-[4/3] overflow-hidden bg-ink">
              {m.contentType==="video/mp4"?<video muted preload="metadata" src={m.url} className="h-full w-full object-contain"/>:<MagnifiedPhoto src={m.url} alt={m.altFr ?? m.filename} className="h-full w-full object-contain" loading="lazy" />}
            </div>
            <figcaption className="p-3">
              <p className="truncate font-mono text-[0.6875rem] text-paper/70" dir="ltr">
                {m.filename}
              </p>
              {!(m.altFr ?? "").trim() && (
                <p className="mt-0.5 font-mono text-[0.5625rem] uppercase text-amber-200/80">
                  {t("cms.mediaAltMissing")}
                </p>
              )}
              <p className="mt-0.5 truncate font-mono text-[0.5625rem] text-paper/35" dir="ltr">
                {m.url}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(m);
                    setMsg(null);
                  }}
                  className="font-mono text-[0.625rem] uppercase text-brand hover:underline"
                >
                  {t("cms.altText")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}${m.url}`);
                    setMsg({ ok: true, text: t("cms.copied") });
                  }}
                  className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper"
                >
                  {t("cms.copyUrl")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(t("cms.deleteMediaConfirm"))) remove.mutate({ id: m.id });
                  }}
                  className="ms-auto font-mono text-[0.625rem] uppercase text-red-300/70 hover:underline"
                >
                  {t("cms.deleteMedia")}
                </button>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/80 p-4 backdrop-blur-sm">
          <div className="my-8 w-full max-w-xl border border-paper/20 bg-steel p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-paper">{t("cms.altText")}</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper"
              >
                {t("cms.close")}
              </button>
            </div>

            {editing.contentType==="video/mp4"?<video controls preload="metadata" src={editing.url} className="w-full max-h-48"/>:<MagnifiedPhoto src={editing.url} alt="" className="mb-4 max-h-48 w-full object-contain" />}

            <div className="mb-3 flex flex-wrap gap-1 border-b border-paper/15">
              {LOCALES.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={cn(
                    "-mb-px border-b-2 px-2.5 py-1.5 font-mono text-[0.625rem] uppercase",
                    l === locale ? "border-brand text-paper" : "border-transparent text-paper/50",
                  )}
                >
                  {LOCALE_META[l].flag} {LOCALE_META[l].short}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="mb-1 block font-mono text-[0.625rem] uppercase text-paper/45">
                {t("cms.altText")}
              </span>
              <input
                value={(editing[altKey] as string) ?? ""}
                onChange={(e) => setEditing({ ...editing, [altKey]: e.target.value })}
                dir={LOCALE_META[locale].dir}
                className="w-full border border-paper/20 bg-ink px-2 py-1.5 text-sm text-paper"
              />
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn btn--ghost btn--sm text-paper">
                {t("cms.close")}
              </button>
              <button
                type="button"
                onClick={() => {
                  update.mutate({
                    id: editing.id,
                    patch: {
                      altFr: editing.altFr,
                      altEn: editing.altEn,
                      altAr: editing.altAr,
                      altTr: editing.altTr,
                      altRu: editing.altRu,
                      altUk: editing.altUk,
                    },
                  });
                  setEditing(null);
                }}
                disabled={update.isPending}
                className="btn btn--primary btn--sm"
              >
                {update.isPending ? t("cms.saving") : t("cms.save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
