import { CarrierPacking } from "./CarrierPacking";
import { documentCopy,requestCopy,dimensionLabel,type MarkChoices,type TradeDocType } from "@shared/documentCopy";
import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import OperationsHelp from "./OperationsHelp";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";

type Line = OfferLine;
type DossierLine = { productCode: string; productName: string; quantity: number; fulfillmentPath: "stock" | "production" | "procurement" };

const offerGuidance = {
  fr: ["Renseignez un prix et une quantité pour chaque ligne.", "Enregistrez vos modifications avant de valider.", "Reprendre le brouillon", "Préparer le devis"],
  tr: ["Her satır için fiyat ve miktar girin.", "Onaylamadan önce değişiklikleri kaydedin.", "Taslağa devam et", "Teklif hazırla"],
  en: ["Enter a price and quantity for each line.", "Save changes before approval.", "Resume draft", "Prepare quote"],
  ar: ["أدخل سعر وكمية كل بند.", "احفظ التغييرات قبل الاعتماد.", "متابعة المسودة", "إعداد عرض السعر"],
  ru: ["Укажите цену и количество для каждой позиции.", "Сохраните изменения перед утверждением.", "Продолжить черновик", "Подготовить предложение"],
  uk: ["Вкажіть ціну та кількість для кожної позиції.", "Збережіть зміни перед затвердженням.", "Продовжити чернетку", "Підготувати пропозицію"],
} as const;

// #160 — une ligne sans tarif (vide ou 0,00) n'est jamais facturée en silence :
// elle est signalée avec sa référence, comptée, et bloque validation et envoi.
export const priceWarnings = {
  fr: {
    title: "Tarif manquant sur une ligne",
    missing: (count: number) => `${count} ligne(s) sans tarif : le sous-total est provisoire.`,
    row: "Tarif manquant",
    subtotal: "Sous-total provisoire",
    total: "Total complet (provisoire)",
    blocked: "Tarif manquant : renseignez un prix supérieur à zéro sur chaque ligne pour valider ou envoyer.",
    saved: "Brouillon enregistré. Les lignes sans tarif restent signalées.",
    zeroCharges: (count: number) => `${count} frais ou taxe à zéro : conservé tel quel.`,
  },
  tr: {
    title: "Satırda tarife eksik",
    missing: (count: number) => `${count} satırda tarife yok: ara toplam geçicidir.`,
    row: "Tarife eksik",
    subtotal: "Geçici ara toplam",
    total: "Tam toplam (geçici)",
    blocked: "Tarife eksik: onaylamak veya göndermek için her satıra sıfırdan büyük bir fiyat girin.",
    saved: "Taslak kaydedildi. Tarifesi olmayan satırlar işaretli kalır.",
    zeroCharges: (count: number) => `${count} nakliye veya vergi sıfır: olduğu gibi korunur.`,
  },
  en: {
    title: "Missing price on a line",
    missing: (count: number) => `${count} line(s) without a price: the subtotal is provisional.`,
    row: "Missing price",
    subtotal: "Provisional subtotal",
    total: "Full total (provisional)",
    blocked: "Missing price: enter a price above zero on every line to validate or send.",
    saved: "Draft saved. Lines without a price stay flagged.",
    zeroCharges: (count: number) => `${count} shipping or tax amount at zero: kept as entered.`,
  },
  ar: {
    title: "سعر ناقص في أحد البنود",
    missing: (count: number) => `${count} بندًا بلا سعر: المجموع الفرعي مؤقت.`,
    row: "سعر ناقص",
    subtotal: "المجموع الفرعي المؤقت",
    total: "المجموع الكامل (مؤقت)",
    blocked: "سعر ناقص: أدخل سعرًا أكبر من الصفر لكل بند للاعتماد أو الإرسال.",
    saved: "تم حفظ المسودة. تبقى البنود بلا سعر مُعلَّمة.",
    zeroCharges: (count: number) => `${count} من رسوم الشحن أو الضريبة صفر: يُحفظ كما هو.`,
  },
  ru: {
    title: "В строке отсутствует цена",
    missing: (count: number) => `${count} строка(и) без цены: промежуточный итог условный.`,
    row: "Цена отсутствует",
    subtotal: "Промежуточный итог (условно)",
    total: "Полный итог (условно)",
    blocked: "Цена отсутствует: укажите цену больше нуля в каждой строке, чтобы утвердить или отправить.",
    saved: "Черновик сохранён. Строки без цены остаются отмеченными.",
    zeroCharges: (count: number) => `${count} доставка или налог равны нулю: сохранены как есть.`,
  },
  uk: {
    title: "У рядку відсутня ціна",
    missing: (count: number) => `${count} рядок(ів) без ціни: проміжний підсумок умовний.`,
    row: "Ціна відсутня",
    subtotal: "Проміжний підсумок (умовно)",
    total: "Повний підсумок (умовно)",
    blocked: "Ціна відсутня: вкажіть ціну більшу за нуль у кожному рядку, щоб затвердити або надіслати.",
    saved: "Чернетку збережено. Рядки без ціни залишаються позначеними.",
    zeroCharges: (count: number) => `${count} доставка або податок дорівнюють нулю: збережено як є.`,
  },
} as const;

// Le montant est normalisé comme le fait le serveur : virgule ou point, au
// plus deux décimales. Zéro (« 0 », « 0.00 ») n'est pas un tarif exploitable.
function linePriceState(raw: string): "ok" | "missing" | "zero" | "invalid" {
  const value = raw.trim().replace(",", ".");
  if (!value) return "missing";
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) return "invalid";
  return Number(value) > 0 ? "ok" : "zero";
}

function centsOf(raw: string): bigint {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(raw.trim().replace(",", "."));
  if (!match) return 0n;
  return BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
}

function formatCents(cents: bigint): string {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

/** Sous-total des lignes tarifées et total provisoire, frais et taxes compris. */
function provisionalTotals(lines: Array<{ unitPrice: string; quantity: number }>, shipping: string, tax: string) {
  const subtotal = lines.reduce((sum, line) =>
    sum + centsOf(line.unitPrice) * BigInt(Math.max(1, Math.trunc(line.quantity))), 0n);
  const charges = (shipping.trim() ? centsOf(shipping) : 0n) + (tax.trim() ? centsOf(tax) : 0n);
  return { subtotal: formatCents(subtotal), total: formatCents(subtotal + charges) };
}

type OfferLine = { productCode: string; productName: string; quantity: number; unitPrice: string; fulfillmentPath: "stock" | "production" | "procurement"; promisedQuantity?: number | null; targetDate?: string | null };

/** Lignes d'un brouillon enregistré qui restent sans tarif exploitable. */
export function draftPriceGaps<T extends { unitPrice: string }>(lines: T[]): T[] {
  return lines.filter((line) => linePriceState(line.unitPrice) !== "ok");
}

/**
 * #160 — état de l'atelier de devis pour un jeu de lignes et de frais donné.
 * Le sous-total ne compte que les lignes tarifées ; le total reste provisoire
 * dès qu'une ligne manque de tarif. Un frais ou une taxe à zéro est conservé
 * tel quel et ne bloque rien.
 */
export function offerPriceState(lines: Array<{ unitPrice: string; quantity: number }>, shipping = "", tax = "") {
  const prices = lines.map((line) => linePriceState(line.unitPrice));
  const chargesOk = [shipping, tax].every((value) => !value.trim() || /^\d{1,12}(?:[.,]\d{1,2})?$/.test(value.trim()));
  return {
    prices,
    missing: prices.filter((state) => state === "missing" || state === "zero").length,
    invalid: prices.filter((state) => state === "invalid").length,
    priced: prices.length > 0 && prices.every((state) => state === "ok"),
    chargesOk,
    zeroCharges: [shipping, tax].filter((value) => value.trim() && centsOf(value) === 0n).length,
    complete: prices.length > 0 && prices.every((state) => state === "ok") && chargesOk,
    ...provisionalTotals(lines, shipping, tax),
  };
}

export function offerDraftToSave(lines: OfferLine[], state: ReturnType<typeof offerPriceState>, dirty: boolean, busy: boolean) {
  if (busy || !dirty || !lines.length || state.invalid || !state.chargesOk) return null;
  if (lines.some(line => !line.productCode.trim() || !line.productName.trim()
      || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 9999)) return null;
  // A zero placeholder keeps an unfinished draft editable. It cannot be published.
  return lines.map(line => ({ ...line, unitPrice: line.unitPrice.trim().replace(",", ".") || "0" }));
}

const emptyOffer = { validUntil: "", shippingAmount: "", taxAmount: "", customerMessage: "", internalNote: "" };
const PATHS = ["stock", "production", "procurement"] as const;
const LINE_STATUSES = ["pending", "allocated", "in_production", "qc", "ready", "shipped", "delivered", "backorder"] as const;

const proformaHelp = {
  fr: ["Après acceptation du devis, ouvrez la commande pour créer la proforma.", "Proforma créée. L’envoi par e-mail a échoué. Téléchargez le PDF ou réessayez l’envoi.", "Créer et envoyer la proforma", "Réessayer de charger les options de signature"],
  en: ["Once the quote is accepted, open the order to create the proforma invoice.", "Proforma invoice created. Email delivery failed. Download the PDF or retry delivery.", "Create and send proforma invoice", "Retry loading signature options"],
  tr: ["Teklif kabul edilince proforma fatura oluşturmak için siparişi açın.", "Proforma fatura oluşturuldu. E-posta gönderilemedi. PDF’yi indirin veya göndermeyi yeniden deneyin.", "Proforma oluştur ve gönder", "İmza seçeneklerini tekrar yükle"],
  ar: ["بعد قبول عرض السعر، افتح الطلب لإنشاء الفاتورة الأولية.", "تم إنشاء الفاتورة الأولية وتعذر إرسالها بالبريد الإلكتروني. نزّل ملف PDF أو أعد محاولة الإرسال.", "إنشاء الفاتورة الأولية وإرسالها", "إعادة تحميل خيارات التوقيع"],
  ru: ["После принятия предложения откройте заказ для создания проформы.", "Проформа создана. Отправить письмо не удалось. Скачайте PDF или повторите отправку.", "Создать и отправить проформу", "Загрузить параметры подписи ещё раз"],
  uk: ["Після прийняття пропозиції відкрийте замовлення, щоб створити проформу.", "Проформу створено. Не вдалося надіслати лист. Завантажте PDF або повторіть надсилання.", "Створити та надіслати проформу", "Повторно завантажити параметри підпису"],
} as const;

function downloadBase64(base64: string, name: string) {
  if (typeof document === "undefined") return;
  const raw = base64.includes(",") ? base64.split(",")[1] ?? "" : base64;
  if (!raw) return;
  const bytes = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export default function AdminCommercialFlow() {
  const { t,locale } = useI18n();
  const copy=documentCopy(locale);
  const [proformaStep, proformaUnsent, createProforma, retryProfile] = proformaHelp[locale];
  const profile=trpc.commercialFlow.signingDefaults.useQuery();
  const [choices,setChoices]=useState<Partial<Record<TradeDocType,MarkChoices>>>({});
  // Priorité d'affichage : choix local du type > défaut du type (#200) > défaut global.
  function marksFor(type:TradeDocType):MarkChoices|undefined{
    if(!profile.data) return undefined;
    return choices[type]??profile.data.byType?.[type]??profile.data.defaults;
  }
  function signingOptions(request:boolean,type:TradeDocType) {
    const marks=marksFor(type);
    if(profile.isError && !profile.data) return <button type="button" className="btn btn--ghost btn--sm" disabled={profile.isFetching} onClick={() => void profile.refetch()}>{retryProfile}</button>;
    if(!profile.data||!marks) return <span role="status">{t("cf.loading")}</span>;
    const options=profile.data;
    return <div className="flex flex-wrap items-center gap-3 py-2 text-xs text-ink">
      {(["signature","stamp","request"] as const).map(k=>(k==="request"?request:options[k])&&
        <label key={k} className="flex items-center gap-2">
          <input type="checkbox" checked={marks[k]} onChange={e=>setChoices(prev=>({...prev,[type]:{...marks,[k]:e.target.checked}}))}/>
          {k==="request"?requestCopy[locale]:copy[k]}
        </label>)}
    </div>;
  }
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({
    customerName: "", customerEmail: "", customerCompany: "", locale: "fr" as "fr" | "en" | "ar" | "tr" | "ru" | "uk", currency: "EUR" as "EUR" | "TRY" | "USD" | "GBP",
    customerMessage: "", internalNote: "",
  });
  const [dossierLines, setDossierLines] = useState<DossierLine[]>([{ productCode: "", productName: "", quantity: 1, fulfillmentPath: "stock" }]);
  const [offerLines, setOfferLines] = useState<Line[]>([]);
  const [offerMeta, setOfferMeta] = useState(emptyOffer);
  const [dirty, setDirty] = useState(false);
  const [incomplete, saveFirst, resume, prepare] = offerGuidance[locale];
  const warning = priceWarnings[locale];
  const pricedLines = offerLines.map(l => ({...l,unitPrice:l.unitPrice.trim().replace(",", ".")}));
  // #160 — zéro n'est pas un tarif : une ligne à 0,00 reste à compléter.
  const priceState = offerPriceState(offerLines, offerMeta.shippingAmount, offerMeta.taxAmount);
  const { prices: linePrice, missing: missingPriceLines,
    zeroCharges, subtotal: subtotalProvisional, total: totalProvisional } = priceState;
  const complete = priceState.complete &&
    pricedLines.every(l =>
    l.productCode.trim() && l.productName.trim() && Number.isInteger(l.quantity) && l.quantity >= 1 &&
    l.quantity <= 9999);
  const totals = { subtotal: subtotalProvisional, total: totalProvisional };
  const [dateEdit, setDateEdit] = useState<{ lineId: string; newDate: string; reasonInternal: string; customerMessage: string } | null>(null);
  const emptyShipment={ carrier:"",trackingNumber:"",proofReference:"",packages:"1",incoterm:"",gross:"",net:"",dimensions:"" };
  const [shipment, setShipment] = useState(emptyShipment);
  const [units,setUnits]=useState<Record<string,number>>({});
  const [terms,setTerms]=useState("");
  const [validity,setValidity]=useState("");
  const [afterSales, setAfterSales] = useState({ lineId: "", kind: "return", message: "" });
  const [preview, setPreview] = useState<{ subtotal: string; total: string; lines: Array<{ productCode: string; lineTotal: string }> } | null>(null);
  const utils = trpc.useUtils();

  const list = trpc.commercialFlow.list.useQuery({});
  const detail = trpc.commercialFlow.get.useQuery({ id: openId ?? "" }, { enabled: Boolean(openId) });
  const dossier = detail.data;
  const parcelLines=(dossier?.order?.lines??[]).map(line=>({
    orderLineId:line.id,quantity:units[line.id]??0,code:line.productCode,
    remaining: Math.max(0,(line.fulfillmentPath!=="stock"&&["ready","shipped"].includes(line.status)
      ?line.quantity:Math.min(line.quantity,line.shippedQuantity))-line.packedQuantity),
  }));
  const selected=parcelLines.filter(row=>row.quantity>0);
  function sentFeedback(sent:boolean){setFeedback({ok:sent,text:sent?copy.sent:copy.failed});}
  const retry=trpc.commercialFlow.retryDocument.useMutation({
    onSuccess: (result, input) => {
      if (input.kind === "proforma" && result.sent) issueProforma.reset();
      sentFeedback(result.sent);
    },
    onError:e=>setFeedback({ok:false,text:e.message}),
  });
  function retryButton(kind:"packing"|"proforma",id:string){
    return <button type="button" className="btn btn--ghost btn--sm" disabled={retry.isPending}
      onClick={()=>retry.mutate({kind,id})}>{copy.retry}</button>;
  }

  const create = trpc.commercialFlow.create.useMutation({
    onSuccess: (row) => {
      setCreating(false); openDossier(row.id);
      setFeedback({ ok: true, text: t("cf.saved") }); void list.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const saveDraft = trpc.commercialFlow.saveOfferDraft.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? (missingPriceLines ? warning.saved : t("cf.saved")) : r.error });
      if (r.ok) { setDirty(false); void detail.refetch(); void list.refetch(); }
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const validateOffer = trpc.commercialFlow.validateOffer.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const issueProforma = trpc.commercialFlow.issueProforma.useMutation({
    onSuccess: () => { void detail.refetch(); },
  });
  const publish = trpc.commercialFlow.publishOffer.useMutation({
    onSuccess: (r) => {
      if ("sent" in r) sentFeedback(Boolean(r.sent));
      else setFeedback({ok:false,text:r.error ?? t("cf.error")});
      if ("sent" in r) {setOfferLines([]); setOfferMeta(emptyOffer); setPreview(null);}
      void detail.refetch(); void list.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const resend = trpc.commercialFlow.resendOffer.useMutation({
    onSuccess: r => { if ("sent" in r) sentFeedback(Boolean(r.sent)); else setFeedback({ok:false,text:r.error ?? t("cf.error")}); void detail.refetch(); },
    onError: e => setFeedback({ok:false,text:e.message}),
  });
  const updateLine = trpc.commercialFlow.updateLine.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const allocateStock = trpc.commercialFlow.allocateStock.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const createShipment = trpc.commercialFlow.createShipmentWithLines.useMutation({
    onSuccess: (r) => {
      if(r.ok){sentFeedback(r.sent);setUnits({});setShipment(emptyShipment);}
      else setFeedback({ok:false,text:r.error});
      void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const markDelivered = trpc.commercialFlow.markShipmentDelivered.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const afterSalesList = trpc.commercialFlow.afterSalesList.useQuery(
    { orderId: dossier?.order?.id ?? "" },
    { enabled: Boolean(dossier?.order?.id) },
  );
  const createAfterSales = trpc.commercialFlow.afterSalesCreate.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void afterSalesList.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const updateAfterSales = trpc.commercialFlow.afterSalesUpdate.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void afterSalesList.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const changeDate = trpc.commercialFlow.changeTargetDate.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); setDateEdit(null); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });

  const latestOffer = dossier?.offers?.[0];

  const draft = latestOffer?.status === "draft" ? latestOffer : null;
  // Un brouillon déjà enregistré peut porter des lignes à zéro : on le signale
  // même hors édition, et il ne se valide ni ne s'envoie tant qu'elles restent.
  const draftPriceGap = draft ? draftPriceGaps(draft.lines) : [];
  const busyOffer = saveDraft.isPending || publish.isPending || validateOffer.isPending || resend.isPending;
  const draftToSave = offerDraftToSave(offerLines, priceState, dirty, busyOffer);
  function openDossier(id:string) {
    setFeedback(null);
    setOpenId(id); setOfferLines([]); setOfferMeta(emptyOffer); setPreview(null); setDirty(false);
    setChoices({}); setUnits({}); setShipment(emptyShipment); setTerms(""); setValidity("");
    setAfterSales({lineId:"",kind:"return",message:""}); setDateEdit(null);
  }
  function startOfferFromDossier() {
    if (!dossier) return;
    if (draft) {
      setOfferLines(draft.lines.map(({ productCode, productName, quantity, unitPrice, fulfillmentPath, promisedQuantity, targetDate }) =>
        ({ productCode, productName, quantity, unitPrice, fulfillmentPath, promisedQuantity, targetDate })));
      setOfferMeta({validUntil:draft.validUntil ?? "", shippingAmount:draft.shippingAmount ?? "",
        taxAmount:draft.taxAmount ?? "", customerMessage:draft.customerMessage ?? "", internalNote:draft.internalNote ?? ""});
      setPreview(null); setDirty(false);
      return;
    }
    setDirty(true);
    setOfferLines(dossier.lines.map((line) => ({
      productCode: line.productCode, productName: line.productName, quantity: line.quantity,
      unitPrice: "", fulfillmentPath: line.fulfillmentPath,
      promisedQuantity: line.promisedQuantity ?? null, targetDate: line.targetDate ?? null,
    })));
    setOfferMeta(emptyOffer);
    setPreview(null);
  }

  async function runPreview() {
    if (!dossier) return;
    if (!complete) return;
    const lines = pricedLines;
    try {
      const model = await utils.commercialFlow.previewOffer.fetch({
        reference: dossier.reference, customerName: dossier.customerName, customerEmail: dossier.customerEmail,
        customerCompany: dossier.customerCompany ?? null, customerAddress: dossier.customerAddress ?? null,
        locale: dossier.locale as "fr" | "en" | "ar" | "tr" | "ru" | "uk", currency: dossier.currency as "EUR" | "TRY" | "USD" | "GBP",
        lines, shippingAmount: offerMeta.shippingAmount.trim().replace(",", ".") || null, taxAmount: offerMeta.taxAmount.trim().replace(",", ".") || null,
        validUntil: offerMeta.validUntil || null, customerMessage: offerMeta.customerMessage || null,
      });
      setPreview({ subtotal: model.subtotal, total: model.total, lines: model.lines.map((l) => ({ productCode: l.productCode, lineTotal: l.lineTotal })) });
    } catch (e) {
      setFeedback({ ok: false, text: e instanceof Error ? e.message : t("cf.error") });
    }
  }

  return (
    <AdminShell>
      <OperationsHelp id="flow" />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t("adm.commercialFlow")}</p>
          <h2 className="font-display text-xl font-semibold text-ink">{t("cf.title")}</h2>
        </div>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => setCreating((v) => !v)}>
          {t("cf.newDossier")}
        </button>
      </div>

      {feedback && (
        <div className={`mb-4 border px-4 py-2 text-sm ${feedback.ok ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>
          {feedback.text}
        </div>
      )}

      {creating && (
        <section className="mb-6 rounded-xl border border-hairline bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input className="input" placeholder={t("cf.customer")} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
            <input className="input" placeholder={t("cf.email")} value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} />
            <input className="input" placeholder={t("cf.company")} value={form.customerCompany} onChange={(e) => setForm({ ...form, customerCompany: e.target.value })} />
            <select className="input" value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value as typeof form.locale })}>
              {["fr", "en", "tr", "ar", "ru", "uk"].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <select className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as typeof form.currency })}>
              {["EUR", "TRY", "USD", "GBP"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input className="input" placeholder={t("cf.internalNote")} value={form.internalNote} onChange={(e) => setForm({ ...form, internalNote: e.target.value })} />
          </div>
          <textarea className="input mt-3 w-full" rows={2} placeholder={t("cf.message")} value={form.customerMessage} onChange={(e) => setForm({ ...form, customerMessage: e.target.value })} />
          <div className="mt-3 space-y-2">
            {dossierLines.map((line, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-5">
                <input className="input" placeholder={t("cf.code")} value={line.productCode} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, productCode: e.target.value } : l))} />
                <input className="input sm:col-span-2" placeholder={t("cf.name")} value={line.productName} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, productName: e.target.value } : l))} />
                <input className="input" type="number" min={1} placeholder={t("cf.qty")} value={line.quantity} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, quantity: Number(e.target.value) || 1 } : l))} />
                <select className="input" value={line.fulfillmentPath} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, fulfillmentPath: e.target.value as DossierLine["fulfillmentPath"] } : l))}>
                  {PATHS.map((p) => <option key={p} value={p}>{t(p === "stock" ? "cf.pathStock" : p === "production" ? "cf.pathProduction" : "cf.pathProcurement")}</option>)}
                </select>
              </div>
            ))}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDossierLines([...dossierLines, { productCode: "", productName: "", quantity: 1, fulfillmentPath: "stock" }])}>
              {t("cf.addLine")}
            </button>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn btn--primary btn--sm" disabled={create.isPending}
              onClick={() => create.mutate({ ...form, lines: dossierLines.filter((l) => l.productCode.trim() && l.productName.trim()) })}>
              {t("cf.create")}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCreating(false)}>{t("cf.close")}</button>
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="rounded-xl border border-hairline bg-white">
          <header className="border-b border-hairline px-4 py-3 text-sm font-semibold text-ink">{t("cf.dossiers")}</header>
          {list.isLoading && <div className="p-4"><Spinner label={t("cf.loading")} /></div>}
          {!list.isLoading && (list.data ?? []).length === 0 && (
            <div className="p-4"><EmptyState title={t("cf.noDossiers")} /></div>
          )}
          <ul className="divide-y divide-hairline">
            {(list.data ?? []).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-ink" dir="ltr">{row.reference}</p>
                  <p className="truncate text-sm text-ink">{row.customerName}</p>
                  <p className="truncate text-xs text-muted-foreground">{row.customerEmail}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusPill status={row.status} />
                  <button type="button" className="btn btn--ghost btn--sm" disabled={busyOffer} onClick={() => openDossier(row.id)}>{t("cf.open")}</button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-hairline bg-white">
          {!openId && <div className="p-6 text-sm text-muted-foreground">{t("cf.open")}</div>}
          {openId && detail.isLoading && <div className="p-4"><Spinner label={t("cf.loading")} /></div>}
          {dossier && (
            <div className="p-4">
              <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-semibold text-ink" dir="ltr">{dossier.reference}</p>
                  <p className="text-sm text-ink">{dossier.customerName} · {dossier.customerEmail}</p>
                  <p className="text-xs text-muted-foreground">{dossier.currency} · {dossier.locale}</p>
                </div>
                <StatusPill status={dossier.status} />
              </header>

              <h3 className="mb-2 text-sm font-semibold text-ink">{t("cf.lines")}</h3>
              <ul className="mb-4 divide-y divide-hairline rounded-lg border border-hairline">
                {dossier.lines.map((line) => (
                  <li key={line.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate"><b className="font-mono text-xs" dir="ltr">{line.productCode}</b> · {line.productName}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">× {line.quantity} · {t(line.fulfillmentPath === "stock" ? "cf.pathStock" : line.fulfillmentPath === "production" ? "cf.pathProduction" : "cf.pathProcurement")}</span>
                  </li>
                ))}
              </ul>

              <h3 className="mb-2 text-sm font-semibold text-ink">{t("cf.offers")}</h3>
              {!dossier.order && dossier.status !== "closed" && <p className="mb-3 text-sm text-muted-foreground">{proformaStep}</p>}
              {dossier.offers.length === 0 && <p className="mb-3 text-sm text-muted-foreground">{t("cf.noOffers")}</p>}
              <ul className="mb-3 space-y-2">
                {dossier.offers.map((offer) => (
                  <li key={offer.id} className="rounded-lg border border-hairline p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold" dir="ltr">{offer.number}</span>
                      <span className="flex items-center gap-2">
                        <StatusPill status={offer.status} />
                        {offer.acceptedPdfBase64&&<button type="button" className="btn btn--ghost btn--sm"
                          onClick={()=>downloadBase64(offer.acceptedPdfBase64!,offer.number+"-accepted.pdf")}>{copy.accepted} · PDF</button>}
                        {offer.pdfBase64 && (
                          <button type="button" className="btn btn--ghost btn--sm" onClick={() => downloadBase64(offer.pdfBase64!, `${offer.number}.pdf`)}>
                            {t("cf.downloadPdf")}
                          </button>
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("cf.revision")} {offer.revision} · {offer.total} {offer.currency}
                      {offer.validUntil ? ` · ${t("cf.validUntil")} ${offer.validUntil}` : ""}
                    </p>
                    <ul className="mt-2 space-y-1 text-xs">
                      {offer.lines.map((line) => (
                        <li key={line.id} className="flex justify-between gap-2">
                          <span className="truncate">
                            {line.productCode} × {line.quantity}
                            {line.nsn && <span className="ms-2 font-mono" dir="ltr">NSN {line.nsn}</span>}
                            {line.partNumber && <span className="ms-2 font-mono" dir="ltr">P/N {line.partNumber}</span>}
                            {line.decision && line.decision !== "pending" ? ` · ${line.decision === "accepted" ? t("cf.offerAccepted") : t("cf.offerDeclined")}` : ""}
                          </span>
                          <span className="shrink-0 font-mono">{line.unitPrice} → {line.lineTotal}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>

              {!["accepted", "ordered", "closed"].includes(dossier.status) && (
                <div className="mb-4 rounded-lg border border-hairline p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-ink">{t("cf.saveDraft")}</h4>
                    <button type="button" className="btn btn--ghost btn--sm" disabled={busyOffer || dirty} onClick={startOfferFromDossier}>{draft ? resume : prepare}</button>
                  </div>
                  <fieldset className="min-w-0" disabled={busyOffer} hidden={!offerLines.length}
                    onChange={()=>{setDirty(true);setPreview(null);}}>
                  <div className="space-y-2">
                    {offerLines.map((line, index) => {
                      const gap = linePrice[index] === "missing" || linePrice[index] === "zero";
                      return (
                      <div key={index} className={`grid gap-2 sm:grid-cols-4${gap ? " rounded-md border border-destructive/40 bg-destructive/5 p-2" : ""}`}>
                        <input className="input" placeholder={t("cf.code")} value={line.productCode} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, productCode: e.target.value } : l))} />
                        <input className="input" placeholder={t("cf.name")} value={line.productName} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, productName: e.target.value } : l))} />
                        <input className="input" type="number" min={1} placeholder={t("cf.qty")} value={line.quantity} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, quantity: Number(e.target.value) || 1 } : l))} />
                        <input className="input" placeholder={t("cf.unitPrice")} aria-invalid={gap || undefined} value={line.unitPrice} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, unitPrice: e.target.value } : l))} />
                        <select className="input" value={line.fulfillmentPath} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, fulfillmentPath: e.target.value as Line["fulfillmentPath"] } : l))}>
                          {PATHS.map((p) => <option key={p} value={p}>{t(p === "stock" ? "cf.pathStock" : p === "production" ? "cf.pathProduction" : "cf.pathProcurement")}</option>)}
                        </select>
                        <input className="input" type="number" min={0} placeholder={t("cf.promisedQty")} value={line.promisedQuantity ?? ""} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, promisedQuantity: e.target.value === "" ? null : Number(e.target.value) } : l))} />
                        <input className="input" type="date" value={line.targetDate ?? ""} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, targetDate: e.target.value || null } : l))} />
                        {gap && <p className="text-xs font-medium text-destructive sm:col-span-4">
                          <bdi className="font-mono" dir="ltr">{line.productCode.trim() || `#${index + 1}`}</bdi> · {warning.row}
                        </p>}
                      </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    <input className="input" type="date" value={offerMeta.validUntil} onChange={(e) => setOfferMeta({ ...offerMeta, validUntil: e.target.value })} />
                    <input className="input" placeholder={t("cf.shipping")} value={offerMeta.shippingAmount} onChange={(e) => setOfferMeta({ ...offerMeta, shippingAmount: e.target.value })} />
                    <input className="input" placeholder={t("cf.tax")} value={offerMeta.taxAmount} onChange={(e) => setOfferMeta({ ...offerMeta, taxAmount: e.target.value })} />
                  </div>
                  <textarea className="input mt-2 w-full" rows={2} placeholder={t("cf.message")} value={offerMeta.customerMessage} onChange={(e) => setOfferMeta({ ...offerMeta, customerMessage: e.target.value })} />
                  <input className="input mt-2 w-full" placeholder={t("cf.internalNote")} value={offerMeta.internalNote} onChange={(e) => setOfferMeta({ ...offerMeta, internalNote: e.target.value })} />
                  </fieldset>
                  {!!offerLines.length && (!complete || dirty) && (
                    <p role="status" className="mt-2 text-xs text-muted-foreground">{!complete ? incomplete : saveFirst}</p>
                  )}
                  {missingPriceLines > 0 && (
                    <p role="alert" className="mt-2 text-xs font-medium text-destructive">
                      {warning.title} · {warning.missing(missingPriceLines)}
                    </p>
                  )}
                  {!!offerLines.length && (
                    <dl className="mt-2 grid gap-1 rounded-md border border-hairline bg-paper-2 p-2 text-xs sm:grid-cols-2">
                      <div className="flex justify-between gap-2 sm:flex-col">
                        <dt className="text-muted-foreground">{missingPriceLines > 0 ? warning.subtotal : t("cf.subtotal")}</dt>
                        <dd className="font-mono font-semibold text-ink">{totals.subtotal} {dossier.currency}</dd>
                      </div>
                      <div className="flex justify-between gap-2 sm:flex-col">
                        <dt className="text-muted-foreground">{missingPriceLines > 0 ? warning.total : t("cf.total")}</dt>
                        <dd className="font-mono font-semibold text-ink">{totals.total} {dossier.currency}</dd>
                      </div>
                      {zeroCharges > 0 && (
                        <p className="text-muted-foreground sm:col-span-2">{warning.zeroCharges(zeroCharges)}</p>
                      )}
                    </dl>
                  )}
                  {missingPriceLines > 0 && (
                    <p role="alert" className="mt-2 text-xs font-medium text-destructive">{warning.blocked}</p>
                  )}
                  {preview && (
                    <div className="mt-2 rounded-md border border-hairline bg-paper-2 p-2 text-xs">
                      <p className="font-semibold text-ink">{t("cf.preview")} · {t("cf.total")} {preview.total} {dossier.currency}</p>
                      <ul className="mt-1 space-y-0.5">
                        {preview.lines.map((l, i) => (
                          <li key={i} className="flex justify-between gap-2"><span className="font-mono">{l.productCode}</span><span className="font-mono">{l.lineTotal}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn btn--ghost btn--sm" disabled={busyOffer || !complete} onClick={() => void runPreview()}>
                      {t("cf.preview")}
                    </button>
                    <button type="button" className={draftToSave ? "btn btn--primary btn--sm" : "btn btn--ghost btn--sm"}
                      disabled={!draftToSave}
                      onClick={() => draftToSave && saveDraft.mutate({
                        dossierId: dossier.id,
                        lines: draftToSave,
                        validUntil: offerMeta.validUntil || null,
                        shippingAmount: offerMeta.shippingAmount.trim().replace(",", ".") || null,
                        taxAmount: offerMeta.taxAmount.trim().replace(",", ".") || null,
                        customerMessage: offerMeta.customerMessage || null,
                        internalNote: offerMeta.internalNote || null,
                      })}>
                      {t("cf.saveDraft")}
                    </button>
                    {latestOffer?.status === "draft" && !latestOffer.validatedAt && (
                      <button type="button" className="btn btn--primary btn--sm" disabled={busyOffer || dirty || detail.isFetching || !complete || draftPriceGap.length > 0}
                        onClick={() => validateOffer.mutate({ offerId: latestOffer.id })}>
                        {t("cf.validate")}
                      </button>
                    )}
                    {latestOffer?.status==="published" && (latestOffer.deliveryStatus==="failed" ||
                      (latestOffer.deliveryStatus==="sending" && Date.now()-new Date(latestOffer.updatedAt).getTime()>900000)) && (
                      <button type="button" className="btn btn--ghost btn--sm" disabled={busyOffer||dirty}
                        onClick={()=>resend.mutate({offerId:latestOffer.id})}>{copy.retry}</button>
                    )}
                    {latestOffer?.status==="draft"&&signingOptions(true,"quotation")}
                    {latestOffer?.status === "draft" && latestOffer.validatedAt && (
                      <button type="button" className="btn btn--primary btn--sm" disabled={busyOffer || dirty || detail.isFetching || !marksFor("quotation") || !complete || draftPriceGap.length > 0}
                        onClick={() => publish.mutate({ marks:marksFor("quotation"),offerId: latestOffer.id })}>
                        {t("cf.publish")}
                      </button>
                    )}
                  </div>
                  {draftPriceGap.length > 0 && (
                    <div role="alert" className="mt-2 rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
                      <p className="font-semibold">{warning.title} · {warning.missing(draftPriceGap.length)}</p>
                      <ul className="mt-1 space-y-0.5">
                        {draftPriceGap.map((line) => (
                          <li key={line.id}>
                            <bdi className="font-mono" dir="ltr">{line.productCode}</bdi> · {warning.row}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {dossier.order && (
                <div className="rounded-lg border border-hairline p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{t("cf.order")} <span className="font-mono text-xs" dir="ltr">{dossier.order.reference}</span></h3>
                    <StatusPill status={dossier.order.status} />
                  </div>
                  <ul className="space-y-2">
                    {dossier.order.lines.map((line) => (
                      <li key={line.id} className="rounded-md border border-hairline p-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="min-w-0 truncate"><b className="font-mono" dir="ltr">{line.productCode}</b> · {line.productName} × {line.quantity}</span>
                          <span className="flex items-center gap-1">
                            <select className="input input--sm" value={line.status}
                              onChange={(e) => updateLine.mutate({ lineId: line.id, status: e.target.value as typeof LINE_STATUSES[number] })}>
                              {LINE_STATUSES.map((s) => <option key={s} value={s}>{t(`cf.line${s.charAt(0).toUpperCase()}${s.slice(1)}` as never)}</option>)}
                            </select>
                            {line.fulfillmentPath === "stock" && line.shippedQuantity < line.quantity && (
                              <button type="button" className="btn btn--ghost btn--sm"
                                aria-busy={allocateStock.isPending} disabled={allocateStock.isPending || dossier.order?.status === "cancelled"}
                                onClick={() => allocateStock.mutate({ lineId: line.id, quantity: line.quantity - line.shippedQuantity })}>
                                {t("cf.allocateStock")}
                              </button>
                            )}
                            <button type="button" className="btn btn--ghost btn--sm"
                              onClick={() => setDateEdit({ lineId: line.id, newDate: line.targetDate ?? "", reasonInternal: "", customerMessage: "" })}>
                              {t("cf.changeDate")}
                            </button>
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {t("cf.reserved")} {line.shippedQuantity}/{line.quantity} · {t("cf.shipped")} {Math.min(line.quantity, line.packedQuantity)}/{line.quantity} · {t("cf.delivered")} {line.deliveredQuantity}
                          {line.targetDate ? ` · ${t("cf.targetDate")} ${line.targetDate}` : ""}
                        </p>
                        {dateEdit?.lineId === line.id && (
                          <div className="mt-2 grid gap-2 sm:grid-cols-3">
                            <input className="input" type="date" value={dateEdit.newDate} onChange={(e) => setDateEdit({ ...dateEdit, newDate: e.target.value })} />
                            <input className="input" placeholder={t("cf.reason")} value={dateEdit.reasonInternal} onChange={(e) => setDateEdit({ ...dateEdit, reasonInternal: e.target.value })} />
                            <input className="input" placeholder={t("cf.message")} value={dateEdit.customerMessage} onChange={(e) => setDateEdit({ ...dateEdit, customerMessage: e.target.value })} />
                            <button type="button" className="btn btn--primary btn--sm" disabled={!dateEdit.newDate || changeDate.isPending}
                              onClick={() => changeDate.mutate({ lineId: line.id, newDate: dateEdit.newDate, reasonInternal: dateEdit.reasonInternal || null, customerMessage: dateEdit.customerMessage || null })}>
                              {t("cf.save")}
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 border-t border-hairline pt-3">
                    <h4 className="mb-2 text-sm font-semibold text-ink">{t("cf.proforma")}</h4>
                    {issueProforma.variables?.orderId === dossier.order.id && issueProforma.error &&
                      <p role="alert" className="mb-2 text-sm text-destructive">{issueProforma.error.message}</p>}
                    {issueProforma.variables?.orderId === dossier.order.id && issueProforma.data &&
                      <p role="status" className="mb-2 text-sm text-ink">{issueProforma.data.ok
                        ? issueProforma.data.sent ? copy.sent : proformaUnsent
                        : issueProforma.data.error}</p>}
                    {dossier.order.proformas.length?dossier.order.proformas.map(doc=><div key={doc.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono">{doc.number}</span>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={async()=>{
                        try{
                          const docs=await utils.commercialFlow.proformas.fetch({orderId:dossier.order!.id});
                          const file=docs.find(d=>d.id===doc.id);
                          if(!file?.pdfBase64)throw Error();
                          downloadBase64(file.pdfBase64,doc.number+".pdf");
                        }catch{setFeedback({ok:false,text:t("adm.error")});}
                      }}>{t("cf.downloadPdf")}</button>
                      {retryButton("proforma",doc.id)}
                    </div>):<>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="text-xs">{copy.notes}<input className="input w-full" maxLength={2000} value={terms} onChange={e=>setTerms(e.target.value)}/></label>
                        <label className="text-xs">{t("cf.validUntil")}<input className="input w-full" type="date" value={validity} onChange={e=>setValidity(e.target.value)}/></label>
                      </div>
                      {signingOptions(false,"proforma")}
                      <button type="button" className="btn btn--primary btn--sm" disabled={issueProforma.isPending||detail.isFetching||!marksFor("proforma")}
                        onClick={() => issueProforma.mutate({ orderId: dossier.order!.id,marks:marksFor("proforma"),deliveryTerms:terms||null,validUntil:validity||null })}>
                        {createProforma}
                      </button>
                    </>}
                  </div>

                  <div className="mt-3 border-t border-hairline pt-3">
                    <h4 className="mb-2 text-sm font-semibold text-ink">{t("cf.afterSales")}</h4>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select className="input" value={afterSales.lineId} onChange={(e) => setAfterSales({ ...afterSales, lineId: e.target.value })}>
                        <option value="">—</option>
                        {dossier.order.lines.map((line) => (
                          <option key={line.id} value={line.id}>{line.productCode}</option>
                        ))}
                      </select>
                      <select className="input" value={afterSales.kind} onChange={(e) => setAfterSales({ ...afterSales, kind: e.target.value })}>
                        {["return", "repair", "warranty", "complaint"].map((k) => <option key={k} value={k}>{k}</option>)}
                      </select>
                      <input className="input" placeholder={t("cf.message")} value={afterSales.message} onChange={(e) => setAfterSales({ ...afterSales, message: e.target.value })} />
                    </div>
                    <button type="button" className="btn btn--ghost btn--sm mt-2" disabled={createAfterSales.isPending}
                      onClick={() => createAfterSales.mutate({
                        orderId: dossier.order!.id,
                        lineId: afterSales.lineId || null,
                        kind: afterSales.kind as "return" | "repair" | "warranty" | "complaint",
                        message: afterSales.message || null,
                      })}>
                      {t("cf.addAfterSales")}
                    </button>
                    <ul className="mt-2 space-y-1 text-xs">
                      {(afterSalesList.data ?? []).map((row) => (
                        <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span>{row.kind} · {row.status} · {row.message ?? "—"}</span>
                          {row.status !== "closed" && (
                            <button type="button" className="btn btn--ghost btn--sm"
                              onClick={() => updateAfterSales.mutate({ id: row.id, status: "closed" })}>
                              {t("cf.close")}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3 border-t border-hairline pt-3">
                    <h4 className="mb-2 text-sm font-semibold text-ink">{t("cf.shipment")}</h4>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input className="input" placeholder={t("cf.carrier")} value={shipment.carrier} onChange={(e) => setShipment({ ...shipment, carrier: e.target.value })} />
                      <input className="input" placeholder={t("cf.tracking")} value={shipment.trackingNumber} onChange={(e) => setShipment({ ...shipment, trackingNumber: e.target.value })} />
                      <input className="input" placeholder={t("cf.reason")} value={shipment.proofReference} onChange={(e) => setShipment({ ...shipment, proofReference: e.target.value })} />
                    </div>
                    <form className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900" onSubmit={e=>{
                      e.preventDefault();
                      if(!selected.length||createShipment.isPending||!marksFor("packing")) return;
                      createShipment.mutate({ orderId:dossier.order!.id,marks:marksFor("packing"),carrier:shipment.carrier||null,
                        trackingNumber:shipment.trackingNumber||null,proofReference:shipment.proofReference||null,
                        incoterm:shipment.incoterm||null,packages:Number(shipment.packages),
                        dimensions:shipment.dimensions||null,
                        grossWeightKg:shipment.gross||null,netWeightKg:shipment.net||null,
                        lines:selected.map(({orderLineId,quantity})=>({orderLineId,quantity})) });
                    }}>
                      <p className="mb-1 text-sm font-semibold">{copy.packing}</p>
                      <p className="mb-2 text-xs">{copy.choose}</p>
                      {parcelLines.map(row=><label key={row.orderLineId} className="mb-2 flex items-center gap-3 text-sm">
                        <span className="min-w-0 grow break-words font-mono">{row.code}</span>
                        <input className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1" type="number" min={0}
                          max={row.remaining} disabled={!row.remaining} value={row.quantity||""} placeholder="0"
                          onChange={e=>setUnits({...units,[row.orderLineId]:Number(e.target.value)})}/>
                        <span dir="ltr">/ {row.remaining}</span>
                      </label>)}
                      <div className="grid grid-cols-2 gap-2">
                        {(["packages","gross","net","incoterm"] as const).map(k=><label key={k} className="text-xs">
                          {k==="incoterm"?"Incoterm":copy[k]}
                          <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1" type={k==="incoterm"?"text":"number"}
                            required={k==="packages"} min={k==="packages"?1:0} max={k==="packages"?9999:9999999}
                            step={k==="packages"?1:0.001} value={shipment[k]} maxLength={120}
                            onChange={e=>setShipment({...shipment,[k]:e.target.value})}/>
                        </label>)}
                      </div>
                      <label className="mt-2 block text-xs">{dimensionLabel[locale]}
                        <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1" maxLength={240}
                          placeholder="2 × 60 × 40 × 30 cm" value={shipment.dimensions} onChange={e=>setShipment({...shipment,dimensions:e.target.value})}/>
                      </label>
                      {signingOptions(false,"packing")}
                      <button type="submit" className="btn btn--primary btn--sm" aria-busy={createShipment.isPending} disabled={createShipment.isPending||!selected.length||!marksFor("packing")}>
                        {copy.ship}
                      </button>
                    </form>
                    <ul className="mt-2 space-y-1 text-xs">
                      {dossier.order.shipments.map((s) => (
                        <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span>{s.carrier ?? "—"} · {s.trackingNumber ?? "—"} · <StatusPill status={s.status} /></span>
                          {s.hasPackingList&&<>
                            <button type="button" className="btn btn--ghost btn--sm" onClick={async()=>{
                              try{
                                const doc=await utils.commercialFlow.packingListPdf.fetch({shipmentId:s.id});
                                downloadBase64(doc.pdf,doc.fileName);
                              }catch{setFeedback({ok:false,text:t("adm.error")});}
                            }}>{copy.packing} · PDF</button>
                            {retryButton("packing",s.id)}
                            {s.carrier?.trim() && <CarrierPacking shipmentId={s.id} carrier={s.carrier.trim()} />}
                          </>}
                          {s.status !== "delivered" && (
                            <button type="button" className="btn btn--ghost btn--sm"
                              aria-busy={markDelivered.isPending} disabled={markDelivered.isPending || dossier.order?.status === "cancelled" || s.status === "cancelled"}
                              onClick={() => markDelivered.mutate({ shipmentId: s.id, proofReference: shipment.proofReference || null })}>
                              {t("cf.markDelivered")}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
