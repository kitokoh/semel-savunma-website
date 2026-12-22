import { MagnifiedPhoto } from "@/components/MagnifiedPhoto";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ImageOff, ZoomIn } from "lucide-react";
import { localeTagOf, useI18n } from "@/i18n/I18nProvider";
import { ImageLightbox } from "./ImageLightbox";

type Document = {
  id: string;
  title: string;
  url: string | null;
  kind: string;
  contentType: string | null;
  createdAt: Date | string;
};

const titles = {
  tr: "Sevkiyat fotoğrafları", fr: "Photos d’expédition", en: "Shipment photos",
  uk: "Фото відправлення", ru: "Фотографии отправления", ar: "صور الشحنة",
};

export function ShipmentPhotos({ documents = [] }: { documents?: Document[] }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState<string>();
  const [failed, setFailed] = useState<string[]>([]);
  const photos = documents.filter((doc): doc is Document & { url: string } =>
    doc.kind === "transport" && !!doc.contentType?.startsWith("image/") &&
    !!doc.url && /^\/(?:media\/order-photo-|app-storage\/orders\/)/.test(doc.url));
  if (!photos.length) return null;
  const current = photos.find(photo => photo.id === open);
  return (
    <section aria-label={titles[locale]} className="rounded-xl border border-hairline bg-white p-4 text-ink">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Camera className="size-4 text-brand" aria-hidden />{titles[locale]}
        <span className="ms-auto rounded-full bg-paper-2 px-2 py-0.5 font-mono text-xs">{photos.length}</span>
      </h3>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,13rem),1fr))]">
        {photos.map(photo => {
          const unavailable = failed.includes(photo.id);
          return (
            <button key={photo.id} type="button" onClick={() => unavailable
              ? setFailed(ids => ids.filter(id => id !== photo.id)) : setOpen(photo.id)}
              className="group overflow-hidden rounded-lg border border-hairline text-start transition hover:border-brand focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-70">
              <span className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-paper-2">
                {unavailable ? <span className="grid justify-items-center gap-2 text-sm"><ImageOff aria-hidden />{t("cat.retry")}</span> : <>
                  <MagnifiedPhoto loading="lazy" src={photo.url} alt={photo.title} onError={() => setFailed(ids => [...ids, photo.id])}
                    className="absolute inset-0 size-full cursor-zoom-in object-contain" />
                  <ZoomIn aria-hidden className="pointer-events-none absolute bottom-2 end-2 size-8 rounded-full bg-ink/80 p-2 text-white" />
                </>}
              </span>
              <span className="block truncate px-3 pt-2 text-sm font-semibold">{photo.title}</span>
              <span className="block px-3 pb-2 text-xs text-muted-foreground">
                {new Date(photo.createdAt).toLocaleString(localeTagOf(locale), {dateStyle:"medium", timeStyle:"short"})}
              </span>
            </button>
          );
        })}
      </div>
      {current && createPortal(<ImageLightbox src={current.url} alt={current.title}
        labels={{ title: titles[locale], close:t("detail.zoomClose"), zoomIn:t("detail.zoomIn"),
          zoomOut:t("detail.zoomOut"), reset:t("detail.lightboxReset"), hint:t("detail.lightboxHint") }}
        onClose={() => setOpen(undefined)} />, document.body)}
    </section>
  );
}
