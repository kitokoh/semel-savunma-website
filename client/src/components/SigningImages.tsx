import { useState } from "react";
import { documentCopy, type SigningImages as Images } from "@shared/documentCopy";
import { useI18n } from "@/i18n/I18nProvider";

async function boundedImage(file: File) {
  if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 4 * 1024 * 1024) throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 620 / bitmap.width, 340 / bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx || canvas.width < 4 || canvas.height < 4) throw Error();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", 0.87);
    if (result.length > 175000) throw Error();
    return result;
  } finally {
    bitmap.close();
  }
}

export function SigningImages({
  logo=false,
  value,
  onChange,
  onBusy,
}: {
  value: Images;
  logo?:boolean;
  onChange: (v: Images) => void;
  onBusy: (v: boolean) => void;
}) {
  const { locale } = useI18n();
  const l = documentCopy(locale);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <fieldset disabled={busy} className="grid gap-3 py-2 sm:grid-cols-2">
      {(logo ? (["stamp"] as const) : (["signature", "stamp"] as const)).map((key) => (
        <div key={key} className="rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900">
          <label className="grid gap-2 font-medium">
            {logo?"Logo":l[key]}
            {value[key] && <img src={value[key]} alt={logo?"Logo":l[key]} className="h-20 w-full object-contain" />}
            <input
              type="file"
              accept="image/jpeg,image/png"
              className="w-full text-xs file:mr-2 file:rounded-md file:bg-slate-100 file:px-2 file:py-1"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setBusy(true);
                onBusy(true);
                setError(false);
                try {
                  onChange({ ...value, [key]: await boundedImage(file) });
                } catch {
                  setError(true);
                } finally {
                  setBusy(false);
                  onBusy(false);
                }
              }}
            />
          </label>
          {value[key] && (
            <button
              className="mt-2 text-xs font-medium text-red-700"
              type="button"
              onClick={() => onChange({ ...value, [key]: undefined })}
            >
              {l.remove}
            </button>
          )}
        </div>
      ))}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {l.imageError}
        </p>
      )}
    </fieldset>
  );
}
