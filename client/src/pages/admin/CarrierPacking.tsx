import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { documentCopy } from "@shared/documentCopy";

const text = {
  fr: ["Envoyer au transporteur", "E-mail du transporteur", "Je confirme que cette adresse est autorisée à recevoir la liste de colisage, avec les coordonnées de livraison et sans prix.", "Adresse verrouillée après la première tentative.", "Envoi en cours de vérification", "Vérifiez le transporteur et utilisez une adresse différente de celle du client."],
  en: ["Send to carrier", "Carrier email", "I confirm this address may receive the packing list, including delivery details and no prices.", "The address is locked after the first attempt.", "Delivery is being checked", "Check the carrier and use an address different from the customer's."],
  tr: ["Taşıyıcıya gönder", "Taşıyıcının e-postası", "Bu adresin teslimat bilgilerini içeren, fiyat içermeyen çeki listesini almaya yetkili olduğunu onaylıyorum.", "İlk denemeden sonra adres kilitlenir.", "Gönderim kontrol ediliyor", "Taşıyıcıyı kontrol edin ve müşterininkinden farklı bir adres kullanın."],
  ar: ["إرسال إلى الناقل", "البريد الإلكتروني للناقل", "أؤكد أن هذا العنوان مخول باستلام قائمة التعبئة التي تتضمن بيانات التسليم دون الأسعار.", "يتم تثبيت العنوان بعد المحاولة الأولى.", "جارٍ التحقق من الإرسال", "تحقق من الناقل واستخدم عنوانًا مختلفًا عن عنوان العميل."],
  ru: ["Отправить перевозчику", "Электронная почта перевозчика", "Подтверждаю, что на этот адрес можно отправить упаковочный лист с данными доставки без цен.", "После первой попытки адрес изменить нельзя.", "Отправка проверяется", "Проверьте перевозчика и укажите адрес, отличный от адреса клиента."],
  uk: ["Надіслати перевізнику", "Електронна пошта перевізника", "Підтверджую, що на цю адресу можна надіслати пакувальний лист із даними доставки без цін.", "Після першої спроби адресу змінити не можна.", "Надсилання перевіряється", "Перевірте перевізника й укажіть адресу, відмінну від адреси клієнта."],
} as const;

export function CarrierPacking({ shipmentId, carrier }: { shipmentId: string; carrier: string }) {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [verified, setVerified] = useState("");
  const [title, label, consent, lock, pending, invalid] = text[locale];
  const copy = documentCopy(locale);
  const delivery = trpc.commercialFlow.carrierDelivery.useQuery(
    { shipmentId }, { enabled: open, retry: false, refetchInterval: q => open && q.state.data?.status === "sending" ? 15000 : false },
  );
  const send = trpc.commercialFlow.sendCarrierPacking.useMutation({
    onSettled: async () => {
      setVerified("");
      await delivery.refetch();
    },
  });
  const address = delivery.data?.recipient || recipient;
  const confirmed = !!address.trim() && verified === address;
  const status = delivery.data?.status;
  return (
    <details className="max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
      onToggle={e => { setOpen(e.currentTarget.open); setVerified(""); }}>
      <summary className="cursor-pointer font-semibold text-blue-900">{title}</summary>
      {open && <div className="mt-3 grid max-w-sm gap-3 text-sm">
        <strong>{carrier} · {copy.packing}</strong>
        {delivery.isError ? <button type="button" onClick={() => void delivery.refetch()}>{t("adm.error")} · {copy.retry}</button>
        : delivery.isPending ? <span role="status">…</span>
        : status === "sent" || status === "sending" ?
          <p role="status">{status === "sent" ? copy.sent : pending} · <bdi>{address}</bdi></p>
        : <form className="grid gap-3" onSubmit={e => {
            e.preventDefault();
            if (!confirmed || send.isPending) return;
            send.mutate({ shipmentId, carrier, recipient: address.trim(), confirmed: true });
          }}>
            <label className="grid gap-1">{label}
              <input type="email" required autoComplete="off" dir="ltr" maxLength={254} className="input min-w-0"
                readOnly={!!delivery.data || send.isPending} value={address}
                onChange={e => { setRecipient(e.currentTarget.value); setVerified(""); send.reset(); }} />
            </label>
            <p className="text-xs text-slate-600">{lock}</p>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" required disabled={send.isPending || !address.trim()}
                checked={confirmed} onChange={e => setVerified(e.target.checked ? address : "")} />
              <span>{consent}</span>
            </label>
            {(send.isError || status === "failed" || send.data?.outcome === "invalid" || send.data?.outcome === "locked") &&
              <p role="alert" className="text-red-700">{send.data?.outcome === "invalid" ? invalid :
                send.data?.outcome === "locked" ? lock : copy.failed}</p>}
            <button type="submit" className="btn btn--primary btn--sm" disabled={!confirmed || send.isPending}>
              {status === "failed" ? copy.retry : title}
            </button>
          </form>}
      </div>}
    </details>
  );
}
