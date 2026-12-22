import { MagnifiedPhoto } from "@/components/MagnifiedPhoto";
import { useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

/**
 * Sélecteur d'image de la médiathèque.
 *
 * Utilisé partout où l'admin choisit une image (référence produit, galerie
 * institutionnelle, contenu éditorial) : l'image est téléversée par le même
 * chemin que la médiathèque (`cms.uploadMedia`), puis son URL `/media/<id>`
 * est renvoyée à l'appelant. Aucun chemin n'est saisi à la main : un chemin
 * tapé à la main finit toujours par pointer vers un fichier inexistant.
 */

const MAX_BYTES = 8 * 1024 * 1024;

type MediaRow = { id: string; url: string; filename: string; folder: string };

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

export function MediaPicker({
  value,
  onChange,
  folder = "general",
  inputId,
}: {
  value: string;
  onChange: (url: string) => void;
  folder?: string;
  inputId?: string;
}) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const list = trpc.cms.adminMedia.useQuery(undefined, { enabled: open });
  const upload = trpc.cms.uploadMedia.useMutation();

  const rows: MediaRow[] = (list.data ?? []).filter(m=>!m.contentType?.startsWith("video/")) as MediaRow[];

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (file.size > MAX_BYTES) {
          setError(`${file.name} — ${t("cms.uploadError")} (8 Mo)`);
          continue;
        }
        const dataBase64 = await readAsBase64(file);
        const row = await upload.mutateAsync({
          filename: file.name,
          contentType: file.type || "image/jpeg",
          dataBase64,
          folder,
        });
        onChange((row as MediaRow).url);
        utils.cms.adminMedia.invalidate();
        utils.cms.publicMedia.invalidate();
      }
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("cms.uploadError"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-paper/20 bg-ink/60">
          {value ? (
            <MagnifiedPhoto src={value} alt="" className="h-full w-full object-contain" loading="lazy" />
          ) : (
            <span className="font-mono text-[0.5625rem] uppercase text-paper/30">—</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-[0.625rem] text-paper/45" dir="ltr" title={value}>
            {value || t("cms.pickImageNone")}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="border border-paper/25 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/80 transition-colors hover:border-brand hover:text-paper"
            >
              {value ? t("cms.changeImage") : t("cms.pickImage")}
            </button>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
              className="border border-paper/25 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/80 transition-colors hover:border-brand hover:text-paper disabled:opacity-50"
            >
              {uploading ? t("cms.uploading") : t("cms.upload")}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="px-1.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/40 hover:text-red-300"
              >
                {t("cms.deleteMedia")}
              </button>
            )}
          </div>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onFiles(e.target.files)}
        />
      </div>

      {error && <p className="text-xs text-red-300">{error}</p>}

      {/* Chemin direct, pour une image déjà publiée dans /public. */}
      <input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        dir="ltr"
        aria-label={t("cms.imagePath")}
        placeholder="/images/…"
        className="w-full border border-paper/20 bg-ink px-2.5 py-1.5 font-mono text-[0.6875rem] text-paper/80"
      />

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={t("cms.pickImage")}
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-3xl overflow-y-auto border border-paper/20 bg-ink p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-paper">{t("cms.pickImage")}</h3>
                <p className="mt-0.5 text-xs text-paper/50">{t("cms.pickImageHint")}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="border border-paper/25 px-2.5 py-1 font-mono text-[0.625rem] uppercase text-paper/70 hover:text-paper"
              >
                {t("cms.close")}
              </button>
            </div>

            {list.isLoading && <p className="py-8 text-center text-sm text-paper/50">{t("adm.loading")}</p>}
            {list.isError && <p className="py-8 text-center text-sm text-red-300">{t("adm.error")}</p>}
            {list.isSuccess && rows.length === 0 && (
              <p className="py-8 text-center text-sm text-paper/50">{t("cms.pickImageNone")}</p>
            )}

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {rows.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onChange(m.url);
                    setOpen(false);
                  }}
                  className={cn(
                    "group border p-1 transition-colors",
                    value === m.url ? "border-brand" : "border-paper/15 hover:border-paper/40",
                  )}
                  title={m.filename}
                >
                  <span className="block aspect-square overflow-hidden bg-ink/60">
                    <MagnifiedPhoto src={m.url} alt="" className="h-full w-full object-contain" loading="lazy" />
                  </span>
                  <span className="mt-1 block truncate font-mono text-[0.5625rem] text-paper/45" dir="ltr">
                    {m.filename}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                className="border border-brand bg-brand px-3 py-1.5 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-white disabled:opacity-50"
              >
                {uploading ? t("cms.uploading") : t("cms.upload")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
