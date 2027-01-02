import { useRef, useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { Brand } from "@/components/SiteHeader";
import { SigningImages } from "@/components/SigningImages";
import { documentCopy, type SigningImages as Images } from "@shared/documentCopy";
import { useI18n } from "@/i18n/I18nProvider";
import { isInvalidDocument, recovery } from "./publicDocumentRecovery";

// Lot FL · Signature client de la proforma (#200).
//
// Écran public `/proforma/:token`. Le jeton est la seule clé du document :
// tout l'état du formulaire (nom, signature, cachet, erreur, réponse tardive)
// vit dans un composant dont la clé est le jeton, de sorte qu'un changement
// de lien reparte d'un formulaire vide et ne réaffiche jamais une ancienne
// signature. La validation reste entièrement côté serveur : ce composant
// n'envoie que le nom et, si le client en a déposé, les images optionnelles.

const COPY = {
  fr: { title: "Signer la proforma", intro: "Vérifiez les lignes puis signez la proforma pour confirmer votre commande.", name: "Nom du signataire", submit: "Signer la proforma", sending: "Signature…", success: "Proforma signée. Nous émettons votre facture.", already: "Cette proforma a déjà été signée.", expired: "Cette proforma a expiré. Contactez-nous pour recevoir une version actualisée.", invalid: "Lien invalide ou expiré.", total: "Total", valid: "Valable jusqu'au", ref: "Référence", qty: "Qté", unit: "P.U.", subtotal: "Sous-total" },
  en: { title: "Sign the proforma", intro: "Review the lines then sign the proforma to confirm your order.", name: "Signatory name", submit: "Sign the proforma", sending: "Signing…", success: "Proforma signed. We are issuing your invoice.", already: "This proforma has already been signed.", expired: "This proforma has expired. Contact us for an updated version.", invalid: "Invalid or expired link.", total: "Total", valid: "Valid until", ref: "Reference", qty: "Qty", unit: "Unit price", subtotal: "Subtotal" },
  tr: { title: "Proformayı imzala", intro: "Satırları kontrol edip siparişinizi onaylamak için proformayı imzalayın.", name: "İmzalayanın adı", submit: "Proformayı imzala", sending: "İmzalanıyor…", success: "Proforma imzalandı. Faturanızı düzenliyoruz.", already: "Bu proforma zaten imzalandı.", expired: "Bu proformanın süresi doldu. Güncel bir belge için bizimle iletişime geçin.", invalid: "Geçersiz veya süresi dolmuş bağlantı.", total: "Toplam", valid: "Geçerlilik tarihi", ref: "Referans", qty: "Adet", unit: "Birim fiyat", subtotal: "Ara toplam" },
  ar: { title: "توقيع الفاتورة المبدئية", intro: "راجع البنود ثم وقّع الفاتورة المبدئية لتأكيد طلبك.", name: "اسم الموقّع", submit: "توقيع الفاتورة المبدئية", sending: "جارٍ التوقيع…", success: "تم توقيع الفاتورة المبدئية. نصدر فاتورتك الآن.", already: "تم توقيع هذه الفاتورة المبدئية بالفعل.", expired: "انتهت صلاحية الفاتورة المبدئية. تواصل معنا للحصول على نسخة محدّثة.", invalid: "رابط غير صالح أو منتهي.", total: "الإجمالي", valid: "صالحة حتى", ref: "المرجع", qty: "الكمية", unit: "سعر الوحدة", subtotal: "الإجمالي الفرعي" },
  ru: { title: "Подписать проформу", intro: "Проверьте позиции и подпишите проформу, чтобы подтвердить заказ.", name: "Имя подписанта", submit: "Подписать проформу", sending: "Подписание…", success: "Проформа подписана. Мы выставляем счёт.", already: "Эта проформа уже подписана.", expired: "Срок действия проформы истёк. Свяжитесь с нами, чтобы получить новую версию.", invalid: "Недействительная или просроченная ссылка.", total: "Итого", valid: "Действует до", ref: "Артикул", qty: "Кол-во", unit: "Цена", subtotal: "Сумма позиции" },
  uk: { title: "Підписати проформу", intro: "Перевірте позиції та підпишіть проформу, щоб підтвердити замовлення.", name: "Ім'я підписанта", submit: "Підписати проформу", sending: "Підписання…", success: "Проформу підписано. Ми виставляємо рахунок.", already: "Цю проформу вже підписано.", expired: "Строк дії проформи минув. Зв’яжіться з нами, щоб отримати оновлену версію.", invalid: "Недійсне або прострочене посилання.", total: "Разом", valid: "Дійсна до", ref: "Артикул", qty: "К-сть", unit: "Ціна", subtotal: "Сума позиції" },
} as const;

type Locale = keyof typeof COPY;

type ProformaDocument = {
  kind: string;
  number: string;
  amount?: string | null;
  currency?: string | null;
  validUntil?: string | null;
  acceptedAt?: string | null;
  signedAt?: string | null;
  documentId?: string;
  order: {
    reference: string;
    locale?: string | null;
    currency: string;
    items: { productCode: string; productName: string; quantity: number; unitPrice: string }[];
  };
};

const IMAGE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_IMAGE = 175000;

/** Copie filtrée des marques : une image non conforme est ignorée, jamais envoyée. */
function marksOf(images: Images): Images | undefined {
  const clean: Images = {};
  if (images.signature && IMAGE.test(images.signature) && images.signature.length <= MAX_IMAGE) clean.signature = images.signature;
  if (images.stamp && IMAGE.test(images.stamp) && images.stamp.length <= MAX_IMAGE) clean.stamp = images.stamp;
  return clean.signature || clean.stamp ? clean : undefined;
}

function lineTotal(unitPrice: string, quantity: number) {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(unitPrice.trim());
  const cents = match ? (BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0")) * BigInt(quantity) : 0n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export default function ProformaSign() {
  const { token = "" } = useParams<{ token: string }>();
  // Un nouveau lien ne doit jamais hériter d'une signature, d'une erreur ni
  // d'une réponse tardive du lien précédent.
  return <ProformaLink key={token} token={token} />;
}

function ProformaLink({ token }: { token: string }) {
  const { locale: siteLocale } = useI18n();
  const valid = /^[a-f0-9]{64}$/.test(token);
  const info = trpc.customerOrders.byToken.useQuery({ token }, {
    enabled: valid, retry: false, gcTime: 0, refetchOnMount: "always",
  });
  const locale = (info.data?.order.locale || siteLocale) as Locale;
  const c = COPY[locale] ?? COPY.en;
  const [network, retry] = recovery[locale] ?? recovery.en;
  const denied = isInvalidDocument(info.error?.data?.code);
  const canRetry = valid && info.isError && !denied;

  if (valid && info.isLoading) {
    return <main className="mx-auto max-w-2xl p-8"><Brand /><p role="status" className="mt-6">…</p></main>;
  }
  if (!valid || info.isError || !info.data || info.data.kind !== "proforma" || info.isPlaceholderData) {
    return <main className="mx-auto max-w-2xl p-8 text-paper"><Brand />
      <p role="alert" className="my-6">{canRetry ? network : c.invalid}</p>
      {canRetry && <button className="btn btn--primary" disabled={info.isFetching} onClick={() => void info.refetch()}>{retry}</button>}
    </main>;
  }
  const d = info.data as ProformaDocument;
  // Le document identifie le formulaire : changer de lien ou de révision
  // remonte un formulaire neuf, sans signature ni erreur héritées.
  return <ProformaForm key={`form:${token}`} token={token} d={d} c={c} info={info} />;
}

function ProformaForm({
  token, d, c, info,
}: {
  token: string;
  d: ProformaDocument;
  c: (typeof COPY)[Locale];
  info: { isFetching: boolean; refetch: () => Promise<{ isSuccess: boolean; data?: unknown }> };
}) {
  const locale = (d.order.locale || "en") as Locale;
  const [network, , changed] = recovery[locale] ?? recovery.en;
  const l = documentCopy(locale);
  const [name, setName] = useState("");
  const [images, setImages] = useState<Images>({});
  const [reading, setReading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const sign = trpc.customerOrders.signProforma.useMutation({ retry: false });
  const busy = sign.isPending || reading || info.isFetching;

  const decidedAt = d.signedAt;
  const already = Boolean(decidedAt) || done;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
  const expired = Boolean(d.validUntil && d.validUntil < today);
  const canSubmit = !busy && !lock.current && !already && !expired && name.trim().length >= 2;

  async function submit() {
    if (!canSubmit || lock.current) return;
    lock.current = true;
    setError(null);
    const marks = marksOf(images);
    try {
      const result = await sign.mutateAsync({ token, name: name.trim(), ...(marks ? { images: marks } : {}) });
      if (result.ok) setDone(true);
      else setError(changed);
    } catch {
      // Le serveur a pu enregistrer la signature avant la coupure : on relit
      // le même lien, sans jamais soumettre une seconde fois.
      const check = await info.refetch();
      const signed = (check.data as ProformaDocument | undefined)?.signedAt;
      if (check.isSuccess && signed) setDone(true);
      else setError(network);
    } finally {
      lock.current = false;
    }
  }

  const total = d.order.items.reduce((s, line) => s + BigInt(lineTotal(line.unitPrice, line.quantity).replace(".", "")), 0n);
  const fallbackTotal = `${total / 100n}.${String(total % 100n).padStart(2, "0")}`;

  return (
    <main lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="mx-auto max-w-2xl px-4 py-8 text-paper sm:px-8">
      <Brand />
      <h1 className="mt-6 font-display text-2xl">{c.title}</h1>
      <p className="mt-2 text-sm text-paper/70">{c.intro}</p>
      <p className="mt-4 font-mono text-xs text-paper/50" dir="ltr">{d.number} · {d.order.reference}</p>
      <div className="mt-4 overflow-x-auto"><table className="w-full border-collapse text-sm">
        <thead><tr className="text-start text-xs text-paper/50"><th className="p-2 text-start">{c.ref}</th><th className="p-2 text-start">{c.qty}</th><th className="p-2 text-start">{c.unit}</th><th className="p-2 text-start">{c.subtotal}</th></tr></thead>
        <tbody>
          {d.order.items.map((line, i) => (
            <tr key={i} className="border-t border-paper/10">
              <td className="p-2"><span className="font-mono text-xs" dir="ltr">{line.productCode}</span> · {line.productName}</td>
              <td className="p-2">{line.quantity}</td>
              <td className="p-2">{line.unitPrice} {d.order.currency}</td>
              <td className="p-2">{lineTotal(line.unitPrice, line.quantity)} {d.order.currency}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="mt-3 text-end text-lg font-semibold">{c.total} : {d.amount ?? fallbackTotal} {d.currency ?? d.order.currency}</p>
      {d.validUntil && <p className="text-end text-xs text-paper/50">{c.valid} {d.validUntil}</p>}

      {already ? (
        <p role="status" className="mt-6 border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{decidedAt ? c.already : c.success}</p>
      ) : expired ? (
        <p role="alert" className="mt-6 border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">{c.expired}</p>
      ) : (
        <form className="mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <label className="text-xs text-paper/60">{c.name}
            <input required minLength={2} maxLength={160} disabled={busy} value={name} onChange={(e) => setName(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
          </label>
          <p className="text-sm text-paper/70">{l.optional}</p>
          <SigningImages value={images} onChange={setImages} onBusy={setReading} />
          <button type="submit" disabled={!canSubmit} className="btn btn--primary">{sign.isPending ? c.sending : c.submit}</button>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        </form>
      )}
    </main>
  );
}
