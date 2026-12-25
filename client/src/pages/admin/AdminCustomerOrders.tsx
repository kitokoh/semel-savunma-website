import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

const COPY = {
  fr: {
    title: "Commandes clients", newOrder: "Nouvelle commande", customer: "Client", email: "E-mail",
    company: "Société", phone: "Téléphone", address: "Adresse", country: "Pays", taxId: "VKN / TCKN",
    taxOffice: "Bureau des impôts", locale: "Langue", currency: "Devise", note: "Note",
    lines: "Lignes", addLine: "Ajouter une ligne", code: "Référence", name: "Désignation", qty: "Qté", unit: "P.U.",
    create: "Enregistrer la commande", creating: "Enregistrement…", cancel: "Annuler",
    sendOffer: "Envoyer l'offre", offerAmount: "Montant de l'offre", validUntil: "Valable jusqu'au",
    sendProforma: "Envoyer la proforma", sendInvoice: "Émettre la facture e-Fatura",
    sent: "Envoyé", failed: "Échec", notSent: "Non envoyé", detail: "Détail", documents: "Documents",
    noOrders: "Aucune commande", noOrdersHint: "Créez une commande pour démarrer le parcours.",
    status: "Statut", actions: "Actions", close: "Fermer", loading: "Chargement…",
    offerSent: "Offre envoyée", offerFailed: "Offre non envoyée", proformaSent: "Proforma envoyée",
    proformaFailed: "Proforma non envoyée", invoiceIssued: "Facture émise", invoiceFailed: "Facture non émise",
    invoiceUuid: "UUID GİB", acceptedBy: "Acceptée par", signedBy: "Signée par", at: "le",
    efaturaMissing: "Intégration e-Fatura non configurée : renseignez-la dans Intégrations → e-Fatura.",
    link: "Lien client", copy: "Copier", copied: "Copié",
  },
  en: {
    title: "Customer orders", newOrder: "New order", customer: "Customer", email: "Email",
    company: "Company", phone: "Phone", address: "Address", country: "Country", taxId: "VKN / TCKN",
    taxOffice: "Tax office", locale: "Language", currency: "Currency", note: "Note",
    lines: "Lines", addLine: "Add a line", code: "Reference", name: "Description", qty: "Qty", unit: "Unit price",
    create: "Save order", creating: "Saving…", cancel: "Cancel",
    sendOffer: "Send offer", offerAmount: "Offer amount", validUntil: "Valid until",
    sendProforma: "Send proforma", sendInvoice: "Issue e-Fatura invoice",
    sent: "Sent", failed: "Failed", notSent: "Not sent", detail: "Detail", documents: "Documents",
    noOrders: "No orders", noOrdersHint: "Create an order to start the flow.",
    status: "Status", actions: "Actions", close: "Close", loading: "Loading…",
    offerSent: "Offer sent", offerFailed: "Offer not sent", proformaSent: "Proforma sent",
    proformaFailed: "Proforma not sent", invoiceIssued: "Invoice issued", invoiceFailed: "Invoice not issued",
    invoiceUuid: "GİB UUID", acceptedBy: "Accepted by", signedBy: "Signed by", at: "on",
    efaturaMissing: "e-Fatura integration not configured: set it in Integrations → e-Fatura.",
    link: "Customer link", copy: "Copy", copied: "Copied",
  },
  tr: {
    title: "Müşteri siparişleri", newOrder: "Yeni sipariş", customer: "Müşteri", email: "E-posta",
    company: "Şirket", phone: "Telefon", address: "Adres", country: "Ülke", taxId: "VKN / TCKN",
    taxOffice: "Vergi dairesi", locale: "Dil", currency: "Para birimi", note: "Not",
    lines: "Satırlar", addLine: "Satır ekle", code: "Referans", name: "Açıklama", qty: "Adet", unit: "Birim fiyat",
    create: "Siparişi kaydet", creating: "Kaydediliyor…", cancel: "İptal",
    sendOffer: "Teklifi gönder", offerAmount: "Teklif tutarı", validUntil: "Geçerlilik tarihi",
    sendProforma: "Proformayı gönder", sendInvoice: "e-Fatura düzenle",
    sent: "Gönderildi", failed: "Başarısız", notSent: "Gönderilmedi", detail: "Ayrıntı", documents: "Belgeler",
    noOrders: "Sipariş yok", noOrdersHint: "Akışı başlatmak için bir sipariş oluşturun.",
    status: "Durum", actions: "İşlemler", close: "Kapat", loading: "Yükleniyor…",
    offerSent: "Teklif gönderildi", offerFailed: "Teklif gönderilemedi", proformaSent: "Proforma gönderildi",
    proformaFailed: "Proforma gönderilemedi", invoiceIssued: "Fatura düzenlendi", invoiceFailed: "Fatura düzenlenemedi",
    invoiceUuid: "GİB UUID", acceptedBy: "Kabul eden", signedBy: "İmzalayan", at: "tarih",
    efaturaMissing: "e-Fatura entegrasyonu yapılandırılmadı: Entegrasyonlar → e-Fatura bölümünden ayarlayın.",
    link: "Müşteri bağlantısı", copy: "Kopyala", copied: "Kopyalandı",
  },
  ar: {
    title: "طلبات العملاء", newOrder: "طلب جديد", customer: "العميل", email: "البريد الإلكتروني",
    company: "الشركة", phone: "الهاتف", address: "العنوان", country: "البلد", taxId: "VKN / TCKN",
    taxOffice: "مكتب الضرائب", locale: "اللغة", currency: "العملة", note: "ملاحظة",
    lines: "البنود", addLine: "إضافة بند", code: "المرجع", name: "الوصف", qty: "الكمية", unit: "سعر الوحدة",
    create: "حفظ الطلب", creating: "جارٍ الحفظ…", cancel: "إلغاء",
    sendOffer: "إرسال العرض", offerAmount: "مبلغ العرض", validUntil: "صالح حتى",
    sendProforma: "إرسال الفاتورة المبدئية", sendInvoice: "إصدار فاتورة e-Fatura",
    sent: "أُرسل", failed: "فشل", notSent: "لم يُرسل", detail: "التفاصيل", documents: "المستندات",
    noOrders: "لا توجد طلبات", noOrdersHint: "أنشئ طلبًا لبدء المسار.",
    status: "الحالة", actions: "الإجراءات", close: "إغلاق", loading: "جارٍ التحميل…",
    offerSent: "أُرسل العرض", offerFailed: "لم يُرسل العرض", proformaSent: "أُرسلت الفاتورة المبدئية",
    proformaFailed: "لم تُرسل الفاتورة المبدئية", invoiceIssued: "أُصدرت الفاتورة", invoiceFailed: "لم تُصدر الفاتورة",
    invoiceUuid: "UUID GİB", acceptedBy: "قبله", signedBy: "وقّعه", at: "في",
    efaturaMissing: "تكامل e-Fatura غير مُعد: اضبطه في التكاملات → e-Fatura.",
    link: "رابط العميل", copy: "نسخ", copied: "تم النسخ",
  },
  ru: {
    title: "Заказы клиентов", newOrder: "Новый заказ", customer: "Клиент", email: "Эл. почта",
    company: "Компания", phone: "Телефон", address: "Адрес", country: "Страна", taxId: "VKN / TCKN",
    taxOffice: "Налоговая инспекция", locale: "Язык", currency: "Валюта", note: "Примечание",
    lines: "Позиции", addLine: "Добавить позицию", code: "Артикул", name: "Наименование", qty: "Кол-во", unit: "Цена",
    create: "Сохранить заказ", creating: "Сохранение…", cancel: "Отмена",
    sendOffer: "Отправить предложение", offerAmount: "Сумма предложения", validUntil: "Действует до",
    sendProforma: "Отправить проформу", sendInvoice: "Выставить счёт e-Fatura",
    sent: "Отправлено", failed: "Ошибка", notSent: "Не отправлено", detail: "Подробности", documents: "Документы",
    noOrders: "Заказов нет", noOrdersHint: "Создайте заказ, чтобы начать процесс.",
    status: "Статус", actions: "Действия", close: "Закрыть", loading: "Загрузка…",
    offerSent: "Предложение отправлено", offerFailed: "Предложение не отправлено", proformaSent: "Проформа отправлена",
    proformaFailed: "Проформа не отправлена", invoiceIssued: "Счёт выставлен", invoiceFailed: "Счёт не выставлен",
    invoiceUuid: "UUID GİB", acceptedBy: "Принял", signedBy: "Подписал", at: "дата",
    efaturaMissing: "Интеграция e-Fatura не настроена: задайте её в разделе Интеграции → e-Fatura.",
    link: "Ссылка для клиента", copy: "Копировать", copied: "Скопировано",
  },
  uk: {
    title: "Замовлення клієнтів", newOrder: "Нове замовлення", customer: "Клієнт", email: "Ел. пошта",
    company: "Компанія", phone: "Телефон", address: "Адреса", country: "Країна", taxId: "VKN / TCKN",
    taxOffice: "Податкова інспекція", locale: "Мова", currency: "Валюта", note: "Примітка",
    lines: "Позиції", addLine: "Додати позицію", code: "Артикул", name: "Найменування", qty: "К-сть", unit: "Ціна",
    create: "Зберегти замовлення", creating: "Збереження…", cancel: "Скасувати",
    sendOffer: "Надіслати пропозицію", offerAmount: "Сума пропозиції", validUntil: "Дійсна до",
    sendProforma: "Надіслати проформу", sendInvoice: "Виставити рахунок e-Fatura",
    sent: "Надіслано", failed: "Помилка", notSent: "Не надіслано", detail: "Деталі", documents: "Документи",
    noOrders: "Замовлень немає", noOrdersHint: "Створіть замовлення, щоб почати процес.",
    status: "Статус", actions: "Дії", close: "Закрити", loading: "Завантаження…",
    offerSent: "Пропозицію надіслано", offerFailed: "Пропозицію не надіслано", proformaSent: "Проформу надіслано",
    proformaFailed: "Проформу не надіслано", invoiceIssued: "Рахунок виставлено", invoiceFailed: "Рахунок не виставлено",
    invoiceUuid: "UUID GİB", acceptedBy: "Прийняв", signedBy: "Підписав", at: "дата",
    efaturaMissing: "Інтеграцію e-Fatura не налаштовано: задайте її в розділі Інтеграції → e-Fatura.",
    link: "Посилання для клієнта", copy: "Копіювати", copied: "Скопійовано",
  },
} as const;

type Line = { productCode: string; productName: string; quantity: number; unitPrice: string };

export default function AdminCustomerOrders() {
  const { locale } = useI18n();
  const c = COPY[locale as keyof typeof COPY] ?? COPY.fr;
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [form, setForm] = useState({
    customerName: "", customerEmail: "", customerCompany: "", customerPhone: "", customerAddress: "",
    customerCountry: "", customerTaxId: "", customerTaxOffice: "", locale: "fr", currency: "EUR", note: "",
  });
  const [lines, setLines] = useState<Line[]>([{ productCode: "", productName: "", quantity: 1, unitPrice: "" }]);
  const [offer, setOffer] = useState({ amount: "", validUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), note: "" });

  const list = trpc.customerOrders.list.useQuery({});
  const detail = trpc.customerOrders.get.useQuery({ id: openId ?? "" }, { enabled: Boolean(openId) });
  const efatura = trpc.customerOrders.efaturaStatus.useQuery();

  const create = trpc.customerOrders.create.useMutation({
    onSuccess: () => { setCreating(false); setFeedback({ ok: true, text: c.create }); void list.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const sendOffer = trpc.customerOrders.sendOffer.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? c.offerSent : `${c.offerFailed} — ${r.detail ?? ""}` });
      setLink(r.link ?? null);
      void list.refetch(); void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const sendProforma = trpc.customerOrders.sendProforma.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? c.proformaSent : `${c.proformaFailed} — ${r.detail ?? ""}` });
      setLink(r.link ?? null);
      void list.refetch(); void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const sendInvoice = trpc.customerOrders.sendInvoice.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? `${c.invoiceIssued} · ${c.invoiceUuid} ${r.uuid}` : `${c.invoiceFailed} — ${r.error ?? ""}` });
      void list.refetch(); void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });

  const rows = list.data ?? [];
  const open = detail.data;

  function submitCreate() {
    create.mutate({
      ...form,
      customerCompany: form.customerCompany || null, customerPhone: form.customerPhone || null,
      customerAddress: form.customerAddress || null, customerCountry: form.customerCountry || null,
      customerTaxId: form.customerTaxId || null, customerTaxOffice: form.customerTaxOffice || null,
      note: form.note || null,
      locale: form.locale as "fr" | "en" | "ar" | "tr" | "ru" | "uk",
      currency: form.currency as "EUR" | "TRY" | "USD" | "GBP",
      items: lines.filter((l) => l.productCode && l.productName && l.unitPrice),
    });
  }

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-paper">{c.title}</h1>
        <button type="button" onClick={() => setCreating((v) => !v)} className="btn btn--primary btn--sm">
          {creating ? c.cancel : c.newOrder}
        </button>
      </div>

      {efatura.isSuccess && !efatura.data.configured && (
        <p className="mb-4 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">{c.efaturaMissing}</p>
      )}

      {feedback && (
        <p role="status" className={cn("mb-4 border px-3 py-2 text-xs", feedback.ok ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200" : "border-destructive/40 bg-destructive/10 text-red-200")}>
          {feedback.text}
        </p>
      )}
      {link && (
        <p className="mb-4 flex flex-wrap items-center gap-2 border border-paper/20 bg-ink/40 px-3 py-2 text-xs text-paper/80">
          <span>{c.link}:</span>
          <code className="break-all" dir="ltr">{link}</code>
          <button type="button" className="btn btn--ghost btn--sm text-paper" onClick={() => { void navigator.clipboard?.writeText(link); setFeedback({ ok: true, text: c.copied }); }}>{c.copy}</button>
        </p>
      )}

      {creating && (
        <div className="mb-6 border border-paper/15 bg-steel p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["customerName", c.customer], ["customerEmail", c.email], ["customerCompany", c.company],
              ["customerPhone", c.phone], ["customerAddress", c.address], ["customerCountry", c.country],
              ["customerTaxId", c.taxId], ["customerTaxOffice", c.taxOffice],
            ] as const).map(([key, label]) => (
              <label key={key} className="text-xs text-paper/55">{label}
                <input value={form[key]} onChange={(e) => setForm((v) => ({ ...v, [key]: e.target.value }))}
                  className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
            ))}
            <label className="text-xs text-paper/55">{c.locale}
              <select value={form.locale} onChange={(e) => setForm((v) => ({ ...v, locale: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper">
                {["fr", "en", "tr", "ar", "ru", "uk"].map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label className="text-xs text-paper/55">{c.currency}
              <select value={form.currency} onChange={(e) => setForm((v) => ({ ...v, currency: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper">
                {["EUR", "TRY", "USD", "GBP"].map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label className="text-xs text-paper/55 sm:col-span-2">{c.note}
              <input value={form.note} onChange={(e) => setForm((v) => ({ ...v, note: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
            </label>
          </div>
          <p className="mt-4 text-xs uppercase tracking-[0.08em] text-paper/40">{c.lines}</p>
          <div className="mt-2 space-y-2">
            {lines.map((line, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_5rem_7rem]">
                <input placeholder={c.code} value={line.productCode} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, productCode: e.target.value } : l))} className="input border-paper/20 bg-ink text-paper" />
                <input placeholder={c.name} value={line.productName} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, productName: e.target.value } : l))} className="input border-paper/20 bg-ink text-paper" />
                <input type="number" min={1} placeholder={c.qty} value={line.quantity} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, quantity: Number(e.target.value) || 1 } : l))} className="input border-paper/20 bg-ink text-paper" />
                <input placeholder={c.unit} value={line.unitPrice} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, unitPrice: e.target.value } : l))} className="input border-paper/20 bg-ink text-paper" />
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setLines((v) => [...v, { productCode: "", productName: "", quantity: 1, unitPrice: "" }])} className="btn btn--ghost btn--sm mt-2 text-paper">{c.addLine}</button>
          <div className="mt-4">
            <button type="button" disabled={create.isPending} onClick={submitCreate} className="btn btn--primary btn--sm">
              {create.isPending ? c.creating : c.create}
            </button>
          </div>
        </div>
      )}

      {list.isLoading && <Spinner label={c.loading} />}
      {list.isSuccess && rows.length === 0 && <EmptyState title={c.noOrders} hint={c.noOrdersHint} />}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead><tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
              <th>Réf.</th><th>{c.customer}</th><th>{c.email}</th><th>{c.status}</th><th />
            </tr></thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-xs" dir="ltr">{r.reference}</td>
                  <td className="text-sm">{r.customerName}</td>
                  <td className="font-mono text-xs" dir="ltr">{r.customerEmail}</td>
                  <td><StatusPill status={r.status} /></td>
                  <td className="text-end">
                    <button type="button" onClick={() => { setOpenId(r.id); setFeedback(null); setLink(null); }} className="font-mono text-[0.625rem] uppercase text-brand hover:underline">
                      {c.actions} →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/70" onClick={() => setOpenId(null)} aria-hidden="true" />
          <div className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto border border-paper/20 bg-steel p-6 text-paper">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow mb-1">{open.reference}</p>
                <h3 className="font-display text-xl">{open.customerName}</h3>
                <p className="font-mono text-xs text-paper/50" dir="ltr">{open.customerEmail}</p>
              </div>
              <button type="button" onClick={() => setOpenId(null)} aria-label={c.close} className="text-2xl text-paper/50">×</button>
            </div>

            <p className="mb-3"><StatusPill status={open.status} /></p>

            <ul className="divide-y divide-paper/10 border border-paper/15">
              {open.items.map((l, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span><span className="font-mono text-xs text-brand-soft" dir="ltr">{l.productCode}</span> · {l.productName}</span>
                  <span className="font-mono text-xs text-paper/60">× {l.quantity} · {l.unitPrice} {open.currency}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 grid gap-3 border-t border-paper/15 pt-4 sm:grid-cols-2">
              <label className="text-xs text-paper/55">{c.offerAmount}
                <input type="number" min="0.01" step="0.01" value={offer.amount} onChange={(e) => setOffer((v) => ({ ...v, amount: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              <label className="text-xs text-paper/55">{c.validUntil}
                <input type="date" value={offer.validUntil} onChange={(e) => setOffer((v) => ({ ...v, validUntil: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={sendOffer.isPending || !offer.amount} onClick={() => sendOffer.mutate({ orderId: open.id, amount: offer.amount, validUntil: offer.validUntil, note: offer.note || null })} className="btn btn--primary btn--sm">
                {c.sendOffer}
              </button>
              <button type="button" disabled={sendProforma.isPending} onClick={() => sendProforma.mutate({ orderId: open.id, amount: offer.amount || undefined, validUntil: offer.validUntil || null })} className="btn btn--ghost btn--sm text-paper">
                {c.sendProforma}
              </button>
              <button type="button" disabled={sendInvoice.isPending} onClick={() => sendInvoice.mutate({ orderId: open.id })} className="btn btn--primary btn--sm">
                {c.sendInvoice}
              </button>
            </div>

            <div className="mt-5 border-t border-paper/15 pt-4">
              <p className="mb-2 text-xs uppercase tracking-[0.08em] text-paper/40">{c.documents}</p>
              <ul className="space-y-2">
                {open.documents.map((d) => (
                  <li key={d.id} className="border border-paper/15 px-3 py-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono" dir="ltr">{d.kind.toUpperCase()} · {d.number}</span>
                      <span className={cn("font-mono uppercase", d.deliveryStatus === "sent" ? "text-emerald-300" : "text-brand-soft")}>
                        {d.deliveryStatus === "sent" ? c.sent : d.deliveryStatus === "failed" ? c.failed : c.notSent}
                      </span>
                    </div>
                    {d.deliveryDetail && <p className="mt-1 text-paper/50">{c.detail}: {d.deliveryDetail}</p>}
                    {d.acceptedAt && <p className="mt-1 text-paper/60">{c.acceptedBy} {d.acceptedBy} · {c.at} {new Date(d.acceptedAt).toLocaleString(locale)}</p>}
                    {d.signedAt && <p className="mt-1 text-paper/60">{c.signedBy} {d.signedName} · {c.at} {new Date(d.signedAt).toLocaleString(locale)}</p>}
                    {d.providerUuid && <p className="mt-1 font-mono text-paper/60" dir="ltr">{c.invoiceUuid}: {d.providerUuid} ({d.providerStatus})</p>}
                    {d.providerError && <p className="mt-1 text-red-200">{d.providerError}</p>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
