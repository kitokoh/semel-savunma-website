import { useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { Brand } from "@/components/SiteHeader";

const COPY = {
  fr: { title: "Signer la proforma", intro: "Vérifiez les lignes puis signez la proforma pour confirmer votre commande.", name: "Nom du signataire", sign: "Signer la proforma", signing: "Signature…", signed: "Proforma signée. Nous émettrons votre facture.", already: "Cette proforma a déjà été signée.", expired: "Cette proforma a expiré. Contactez-nous pour recevoir une version actualisée.", invalid: "Lien invalide ou expiré.", total: "Total", valid: "Valable jusqu'au", ref: "Référence", qty: "Qté", unit: "P.U.", subtotal: "Sous-total" },
  en: { title: "Sign the proforma", intro: "Review the lines then sign the proforma to confirm your order.", name: "Signatory name", sign: "Sign the proforma", signing: "Signing…", signed: "Proforma signed. We will issue your invoice.", already: "This proforma has already been signed.", expired: "This proforma has expired. Contact us for an updated version.", invalid: "Invalid or expired link.", total: "Total", valid: "Valid until", ref: "Reference", qty: "Qty", unit: "Unit price", subtotal: "Subtotal" },
  tr: { title: "Proformayı imzala", intro: "Satırları kontrol edip siparişinizi onaylamak için proformayı imzalayın.", name: "İmzalayanın adı", sign: "Proformayı imzala", signing: "İmzalanıyor…", signed: "Proforma imzalandı. Faturanızı düzenleyeceğiz.", already: "Bu proforma zaten imzalandı.", expired: "Bu proformanın süresi doldu. Güncel bir belge için bizimle iletişime geçin.", invalid: "Geçersiz veya süresi dolmuş bağlantı.", total: "Toplam", valid: "Geçerlilik tarihi", ref: "Referans", qty: "Adet", unit: "Birim fiyat", subtotal: "Ara toplam" },
  ar: { title: "توقيع الفاتورة المبدئية", intro: "راجع البنود ثم وقّع الفاتورة المبدئية لتأكيد طلبك.", name: "اسم الموقّع", sign: "توقيع الفاتورة المبدئية", signing: "جارٍ التوقيع…", signed: "تم توقيع الفاتورة المبدئية. سنصدر فاتورتك.", already: "تم توقيع هذه الفاتورة المبدئية بالفعل.", expired: "انتهت صلاحية الفاتورة المبدئية. تواصل معنا للحصول على نسخة محدّثة.", invalid: "رابط غير صالح أو منتهي.", total: "الإجمالي", valid: "صالحة حتى", ref: "المرجع", qty: "الكمية", unit: "سعر الوحدة", subtotal: "الإجمالي الفرعي" },
  ru: { title: "Подписать проформу", intro: "Проверьте позиции и подпишите проформу, чтобы подтвердить заказ.", name: "Имя подписанта", sign: "Подписать проформу", signing: "Подписание…", signed: "Проформа подписана. Мы выставим счёт.", already: "Эта проформа уже подписана.", expired: "Срок действия проформы истёк. Свяжитесь с нами, чтобы получить новую версию.", invalid: "Недействительная или просроченная ссылка.", total: "Итого", valid: "Действует до", ref: "Артикул", qty: "Кол-во", unit: "Цена", subtotal: "Сумма позиции" },
  uk: { title: "Підписати проформу", intro: "Перевірте позиції та підпишіть проформу, щоб підтвердити замовлення.", name: "Ім'я підписанта", sign: "Підписати проформу", signing: "Підписання…", signed: "Проформу підписано. Ми виставимо рахунок.", already: "Цю проформу вже підписано.", expired: "Строк дії проформи минув. Зв’яжіться з нами, щоб отримати оновлену версію.", invalid: "Недійсне або прострочене посилання.", total: "Разом", valid: "Дійсна до", ref: "Артикул", qty: "К-сть", unit: "Ціна", subtotal: "Сума позиції" },
} as const;

function lineTotal(unitPrice: string, quantity: number) {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(unitPrice.trim());
  const cents = match ? (BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0")) * BigInt(quantity) : 0n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export default function ProformaSign() {
  const params = useParams<{ token: string }>();
  const token = params.token ?? "";
  const [name, setName] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const info = trpc.customerOrders.byToken.useQuery({ token }, { enabled: token.length >= 20 });
  const sign = trpc.customerOrders.signProforma.useMutation({
    onSuccess: (r) => { if (r.ok) setDone(true); else setError(r.error); },
    onError: (e) => setError(e.message),
  });
  const locale = (info.data?.order.locale ?? "fr") as keyof typeof COPY;
  const c = COPY[locale] ?? COPY.fr;

  if (info.isLoading) return <main className="mx-auto max-w-2xl p-8"><Brand /><p className="mt-6 text-sm">…</p></main>;
  if (info.isError || !info.data) return <main className="mx-auto max-w-2xl p-8"><Brand /><p className="mt-6 text-sm text-red-300">{c.invalid}</p></main>;

  const d = info.data;
  const total = d.order.items.reduce((s, l) => s + BigInt(lineTotal(l.unitPrice, l.quantity).replace(".", "")), 0n);
  const fallbackTotal = `${total / 100n}.${String(total % 100n).padStart(2, "0")}`;
  const already = Boolean(d.signedAt) || done;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
  const expired = Boolean(d.validUntil && d.validUntil < today);

  return (
    <main className="mx-auto max-w-2xl p-8 text-paper">
      <Brand />
      <h1 className="mt-6 font-display text-2xl">{c.title}</h1>
      <p className="mt-2 text-sm text-paper/70">{c.intro}</p>
      <p className="mt-4 font-mono text-xs text-paper/50" dir="ltr">{d.number} · {d.order.reference}</p>
      <table className="mt-4 w-full border-collapse text-sm">
        <thead><tr className="text-xs text-paper/50"><th className="p-2 text-start">{c.ref}</th><th className="p-2 text-start">{c.qty}</th><th className="p-2 text-start">{c.unit}</th><th className="p-2 text-start">{c.subtotal}</th></tr></thead>
        <tbody>
          {d.order.items.map((l, i) => (
            <tr key={i} className="border-t border-paper/10">
              <td className="p-2"><span className="font-mono text-xs" dir="ltr">{l.productCode}</span> · {l.productName}</td>
              <td className="p-2">{l.quantity}</td>
              <td className="p-2">{l.unitPrice} {d.order.currency}</td>
              <td className="p-2">{lineTotal(l.unitPrice, l.quantity)} {d.order.currency}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-end text-lg font-semibold">{c.total} : {d.amount ?? fallbackTotal} {d.currency ?? d.order.currency}</p>
      {d.validUntil && <p className="text-end text-xs text-paper/50">{c.valid} {d.validUntil}</p>}

      {already ? (
        <p className="mt-6 border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{d.signedAt ? c.already : c.signed}</p>
      ) : expired ? (
        <p className="mt-6 border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">{c.expired}</p>
      ) : (
        <form className="mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); setError(null); sign.mutate({ token, name }); }}>
          <label className="text-xs text-paper/60">{c.name}
            <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
          </label>
          <button type="submit" disabled={sign.isPending} className="btn btn--primary">{sign.isPending ? c.signing : c.sign}</button>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        </form>
      )}
    </main>
  );
}
