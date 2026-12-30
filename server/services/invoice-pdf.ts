import {dimensionLabel} from "@shared/documentCopy";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { jsPDF } from "jspdf";
import { documentCopy, type TradeProfile, type SigningImages } from "@shared/documentCopy";
import { COMPANY } from "../../client/src/content/legal";
import { invoiceLabel, orderStatusLabel, returnKindLabel, toEmailLocale, type EmailLocale } from "./email-i18n";

export type InvoiceLine = {
  productCode: string;
  nsn?: string | null;
  partNumber?: string | null;
  productName: string;
  quantity: number;
  unitPrice?: string | null;
  lineTotal?: string | null;
  targetDate?: string | null;
};
export type InvoiceData = {
  company?: TradeProfile;
  signatory?: SigningImages & { name: string; position: string };
  reference: string;
  date: string | Date;
  customerName: string | null;
  customerEmail: string | null;
  customerCompany?: string | null;
  customerAddress?: string | null;
  customerCountry?: string | null;
  customerTaxId?: string | null;
  customerTaxOffice?: string | null;
  status?: string | null;
  note?: string | null;
  lines: InvoiceLine[];
  locale?: string | null;
  currency?: string | null;
  totalAmount?: string | null;
  validUntil?: string | null;
  subtotal?: string | null;
  shippingAmount?: string | null;
  taxAmount?: string | null;
  orderReference?: string | null;
  packing?: {
    partnerName: string;
    partnerType: "forwarder" | "carrier";
    partnerEmail?: string | null;
    partnerContact?: string | null;
    partnerAddress?: string | null;
    trackingNumber?: string | null;
    packages: number;
    incoterm?: string | null;
    grossWeightKg?: string | null;
    dimensions?:string|null;
    netWeightKg?: string | null;
  };
};

const terms = {
  en: [
    "PROFORMA INVOICE",
    "COMMERCIAL INVOICE",
    "QUOTATION",
    "PACKING LIST",
    "Consignee",
    "Carrier",
    "Forwarder",
    "Tracking",
    "Packages",
    "Gross weight",
    "Net weight",
    "Valid until",
    "Subtotal",
    "Freight",
    "Tax",
    "Due date",
    "Order",
    "Attached is your document for order",
    "Quantity",
  ],
  fr: [
    "FACTURE PROFORMA",
    "FACTURE COMMERCIALE",
    "DEVIS",
    "LISTE DE COLISAGE",
    "Destinataire",
    "Transporteur",
    "Transitaire",
    "Suivi",
    "Colis",
    "Poids brut",
    "Poids net",
    "Valable jusqu’au",
    "Sous-total",
    "Transport",
    "Taxe",
    "Échéance",
    "Commande",
    "Veuillez trouver ci-joint votre document pour la commande",
    "Quantité",
  ],
  tr: [
    "PROFORMA FATURA",
    "TİCARİ FATURA",
    "FİYAT TEKLİFİ",
    "ÇEKİ LİSTESİ",
    "Alıcı",
    "Taşıyıcı",
    "Nakliye acentesi",
    "Takip",
    "Paket",
    "Brüt ağırlık",
    "Net ağırlık",
    "Son geçerlilik",
    "Ara toplam",
    "Nakliye",
    "Vergi",
    "Termin",
    "Sipariş",
    "Ekteki belge şu siparişe aittir",
    "Adet",
  ],
  uk: [
    "РАХУНОК-ПРОФОРМА",
    "КОМЕРЦІЙНИЙ ІНВОЙС",
    "ЦІНОВА ПРОПОЗИЦІЯ",
    "ПАКУВАЛЬНИЙ ЛИСТ",
    "Одержувач",
    "Перевізник",
    "Експедитор",
    "Відстеження",
    "Місця",
    "Вага брутто",
    "Вага нетто",
    "Дійсний до",
    "Проміжна сума",
    "Доставка",
    "Податок",
    "Термін",
    "Замовлення",
    "У вкладенні документ для замовлення",
    "Кількість",
  ],
  ru: [
    "СЧЁТ-ПРОФОРМА",
    "КОММЕРЧЕСКИЙ ИНВОЙС",
    "ЦЕНОВОЕ ПРЕДЛОЖЕНИЕ",
    "УПАКОВОЧНЫЙ ЛИСТ",
    "Получатель",
    "Перевозчик",
    "Экспедитор",
    "Отслеживание",
    "Места",
    "Вес брутто",
    "Вес нетто",
    "Действует до",
    "Промежуточный итог",
    "Доставка",
    "Налог",
    "Срок",
    "Заказ",
    "Во вложении документ для заказа",
    "Количество",
  ],
  ar: [
    "فاتورة أولية",
    "فاتورة تجارية",
    "عرض سعر",
    "قائمة التعبئة",
    "المرسل إليه",
    "الناقل",
    "وكيل الشحن",
    "التتبع",
    "الطرود",
    "الوزن الإجمالي",
    "الوزن الصافي",
    "صالح حتى",
    "المجموع الفرعي",
    "الشحن",
    "الضريبة",
    "الموعد",
    "الطلب",
    "تجدون في المرفقات مستند الطلب",
    "الكمية",
  ],
} as const satisfies Record<EmailLocale, readonly string[]>;

export function documentTerms(locale?: string | null) {
  const [
    proforma,
    invoice,
    quote,
    packing,
    consignee,
    carrier,
    forwarder,
    tracking,
    packages,
    gross,
    net,
    validity,
    subtotal,
    freight,
    tax,
    due,
    order,
    attached,
    qty,
  ] = terms[toEmailLocale(locale || "en")];
  return {
    proforma,
    invoice,
    quote,
    packing,
    consignee,
    carrier,
    forwarder,
    tracking,
    packages,
    gross,
    net,
    validity,
    subtotal,
    freight,
    tax,
    due,
    order,
    attached,
    qty,
  };
}

const requireAsset = createRequire(import.meta.url);
const font = (style: string) =>
  readFileSync(requireAsset.resolve("dejavu-fonts-ttf/ttf/DejaVuSans" + style + ".ttf"), "base64");
const fonts = [font(""), font("-Bold")];
const logo = readFileSync("client/public/images/logo-semel-mark.png");
const navy = "#112D53",
  blue = "#155BA2",
  ink = "#142F48",
  muted = "#475F76",
  white = "#FFFFFF";
const left = 34,
  right = 561,
  width = right - left,
  bottom = 753;
export type Block =
  | {
      t: "text";
      text: string;
      x: number;
      y: number;
      size: number;
      bold: boolean;
      color: string;
      align: "left" | "right";
    }
  | { t: "rect"; x: number; y: number; w: number; h: number; color: string }
  | { t: "logo" }
  | { t: "mark"; image: string; x: number; y: number; w: number; h: number };
function documentPdf() {
  const pdf = new jsPDF({ unit: "pt", format: "a4", putOnlyUsedFonts: true, compress: true });
  fonts.forEach((body, i) => {
    const name = "semel" + i + ".ttf";
    pdf.addFileToVFS(name, body);
    pdf.addFont(name, "Semel", i ? "bold" : "normal");
  });
  return pdf;
}

function dateLabel(value: string | Date) {
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : String(value);
}

export function buildInvoicePages(data: InvoiceData, doc = documentPdf()): Block[][] {
  const locale = toEmailLocale(data.locale || "en");
  const t = documentTerms(locale);
  const copy = documentCopy(locale);
  const seller = data.company ?? COMPANY;
  // Le pays de la société est imprimé une seule fois dans le panneau émetteur :
  // si l'adresse le porte déjà (où qu'il soit placé), on ne l'ajoute pas en
  // doublon. Sinon il est repris de son propre champ, jamais inventé.
  const sellerCountry = (() => {
    const country = (data.company?.country ?? "").trim();
    if (!country) return null;
    const address = (seller.address ?? "").trim();
    const escaped = country.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const alreadyInAddress = new RegExp("(^|[^\\p{L}\\p{N}])" + escaped + "([^\\p{L}\\p{N}]|$)", "iu").test(address);
    return alreadyInAddress ? null : country;
  })();
  const label = (key: Parameters<typeof invoiceLabel>[1]) => invoiceLabel(locale, key);
  const pack = data.packing;
  const priced = !pack && data.lines.some((l) => l.unitPrice != null || l.lineTotal != null);
  const titles: Record<string, string> = { PROFORMA: t.proforma, OFFER: t.quote, INVOICE: t.invoice };
  const title = pack ? t.packing : titles[data.status || ""] || label("title");
  const pages: Block[][] = [];
  let page: Block[] = [];
  let y = 0;
  const rect = (x: number, top: number, w: number, h: number, color: string) =>
    page.push({ t: "rect", x, y: top, w, h, color });
  const txt = (
    text: string,
    x: number,
    top: number,
    size = 9,
    bold = false,
    color = ink,
    align: "left" | "right" = "left",
  ) => {
    if (text) page.push({ t: "text", text, x, y: top, size, bold, color, align });
  };
  const wrap = (value: string, max: number, size = 9, bold = false): string[] => {
    doc.setFont("Semel", bold ? "bold" : "normal").setFontSize(size);
    return doc.splitTextToSize(value.replace(/\s+/g, " ").trim(), max - 3);
  };
  function start() {
    // Page de continuation : bandeau, logo et titre réduits (le titre et le
    // numéro restent imprimés sur chaque page, mais sans la ligne de dates),
    // pour laisser la place aux totaux et au signataire sur la dernière page.
    const continuation = pages.length > 0;
    page = [];
    pages.push(page);
    rect(left, 27, width, 2, navy);
    rect(left, 27, 68, 2, "#B21D2D");
    if (data.company?.logo) page.push({t:"mark",image:data.company.logo,x:left,y:45,w:56,h:36});
    else page.push({ t: "logo" });
    txt("SEMEL", 99, 61, 17, true, navy);
    txt("S A V U N M A", 100, 76, 8, true, blue);
    txt(title, right, 59, 17, true, navy, "right");
    txt(data.reference, right, 77, 10, true, blue, "right");
    rect(left, 92, width, 1, "#D8E2EF");
    if (!continuation) {
      txt(label("date") + "   " + dateLabel(data.date), left, 110, 8.5, true, muted);
      if (data.orderReference) txt(t.order + "   " + data.orderReference, 211, 110, 8.3, true, muted);
      if (data.validUntil && !pack)
        txt(t.validity + "   " + dateLabel(data.validUntil), right, 110, 8.3, true, blue, "right");
      y = 127;
    } else y = 108;
  }
  start();
  function ensure(h: number) {
    if (y + h > bottom) start();
  }
  /** Réserve un bloc : jamais de saut de page pour un seul bloc isolé en haut
   * d'une page neuve (une ligne de paragraphe, le tableau ou le signataire ne
   * doivent pas s'isoler seuls). Sur une page neuve, la hauteur est ramenée à
   * la place réelle et `y` avance d'autant, pour ne pas empiler les pages. */
  function reserve(h: number) {
    const fresh = pages.length > 0 && page.length <= 4; // page de continuation vide
    if (y + h > bottom && !fresh) start();
    const room = fresh ? Math.min(h, bottom - y) : h;
    if (fresh) y += h - room;
    return room;
  }
  function panels(a: string, b: string, one: (string | null | undefined)[], two: (string | null | undefined)[]) {
    const lines = (values: typeof one) =>
      Array.from(new Set(values.filter((s): s is string => !!s?.trim()))).flatMap((s, i) =>
        wrap(s, 231, i === 0 ? 9.4 : 8.5, i === 0).map((text) => ({ text, strong: i === 0 })),
      );
    const l = lines(one),
      r = lines(two);
    let offset = 0;
    do {
      ensure(73);
      const count = Math.min(Math.max(l.length, r.length) - offset, Math.floor((bottom - y - 37) / 12));
      const h = 36 + count * 12;
      for (const [col, rows] of [l, r].entries()) {
        const x = left + col * 269;
        rect(x, y, 258, h, "#F0F5FA");
        txt(col ? b : a, x + 12, y + 16, 8, true, blue);
        rows
          .slice(offset, offset + count)
          .forEach(({ text, strong }, i) =>
            txt(text, x + 12, y + 33 + i * 12, strong ? 9.4 : 8.5, strong, strong ? navy : ink),
          );
      }
      offset += count;
      y += h + 12;
    } while (offset < Math.max(l.length, r.length));
  }
  // Pays vendeur : imprimé dans le panneau émetteur (une seule fois, jamais
  // dupliqué avec l'adresse), ou un tiret explicite si le champ est vide.
  const sellerCountryLine = sellerCountry ?? (data.company?.country?.trim() ? null : "—");
  panels(
    pack ? t.consignee : label("customer"),
    pack ? (pack.partnerType === "carrier" ? t.carrier : t.forwarder) : "SEMEL SAVUNMA",
    [
      data.customerCompany,
      data.customerName,
      data.customerAddress,
      data.customerCountry,
      data.customerEmail,
      data.customerTaxId && [data.customerTaxOffice, data.customerTaxId].filter(Boolean).join(" · "),
    ],
    pack
      ? [
          pack.partnerName,
          pack.partnerContact,
          pack.partnerAddress,
          pack.partnerEmail,
          pack.trackingNumber && t.tracking + "  " + pack.trackingNumber,
        ]
      : [seller.legalName, seller.address, sellerCountryLine, seller.email, seller.phone],
  );
  if (pack) {
    const fields = [
      [t.packages, String(pack.packages)],
      ["Incoterm", pack.incoterm || data.company?.incoterm],
      [t.gross, pack.grossWeightKg && pack.grossWeightKg + " kg"],
      [t.net, pack.netWeightKg && pack.netWeightKg + " kg"],
    ];
    const values = fields.map(([, val]) => wrap(val || "—", 119, 10, true));
    const h = Math.max(...values.map((v) => v.length)) * 12 + 27;
    ensure(h);
    fields.forEach(([key], i) => {
      const x = left + i * 132;
      txt(key!, x + 5, y + 9, 8, true, muted);
      values[i].forEach((v, j) => txt(v, x + 5, y + 24 + j * 12, 10, true, navy));
    });
    y += h;
    if(pack.dimensions){
      const rows=wrap(dimensionLabel[locale]+"  ·  "+pack.dimensions,width-16,9);
      ensure(rows.length*13+9);
      rows.forEach(row=>{txt(row,left+6,y+8,9,true,navy);y+=13;});
      y+=8;
    }
  }
  const cols = priced ? [100, 154, 58, 90, 125] : [136, 301, 90];
  const headers = [
    label("code"),
    label("designation"),
    label("quantity"),
    ...(priced ? [label("unitPrice"), label("lineTotal")] : []),
  ];
  function cells(values: string[], head: boolean, row: number) {
    const fontSize = head ? 7.8 : 8.7;
    const lines = values.map((v, i) =>
      v.split("\n").flatMap(value => wrap(value, cols[i] - 14, fontSize, head || i === 0)));
    const n = Math.max(1, ...lines.map((v) => v.length));
    let pos = 0;
    while (pos < n) {
      // Une ligne ne se coupe pas en deux pages : la place requise est la
      // hauteur entière de la ligne (n blocs), pas seulement un bloc. Sans
      // cela la boucle tournait à vide après un saut de page (count = 0) et
      // empilait des pages sans en-tête.
      const fits = Math.floor((bottom - y - 12) / 11) >= n;
      if (y + 24 > bottom || (!head && !fits)) {
        start();
        if (!head) cells(headers, true, 0);
      }
      const count = Math.max(1, Math.min(n - pos, Math.floor((bottom - y - 12) / 11)));
      const h = 12 + count * 11;
      if (head || row % 2 === 1) rect(left, y, width, h, head ? navy : "#F3F6FA");
      let x = left;
      lines.forEach((column, i) => {
        const numeric = i > 1;
        column
          .slice(pos, pos + count)
          .forEach((v, j) =>
            txt(
              v,
              x + (numeric ? cols[i] - 8 : 8),
              y + 14 + j * 11,
              fontSize,
              head || i === 0,
              head ? white : i === 0 ? blue : ink,
              numeric ? "right" : "left",
            ),
          );
        x += cols[i];
      });
      y += h;
      pos += count;
    }
  }
  reserve(62);
  cells(headers, true, 0);
  data.lines.forEach((line, i) => {
    const desc =
      [line.productName, line.nsn && "NSN " + line.nsn, line.partNumber && "P/N " + line.partNumber,
        !pack && line.targetDate && t.due + " " + dateLabel(line.targetDate)].filter(Boolean).join("\n");
    cells(
      [
        line.productCode,
        desc,
        String(line.quantity),
        ...(priced ? [line.unitPrice ?? "—", line.lineTotal ?? "—"] : []),
      ],
      false,
      i,
    );
  });
  const totalQty = data.lines.reduce((n, l) => n + l.quantity, 0);
  const amounts = pack
    ? []
    : [
        [t.subtotal, data.subtotal],
        [t.freight, data.shippingAmount],
        [t.tax, data.taxAmount],
      ].filter(([, n]) => n != null);
  ensure(50 + amounts.length * 16);
  rect(left, y, width, 1, "#B5C9DE");
  y += 19;
  txt(label("totalItems") + "   " + totalQty, left + 8, y, 9, true, navy);
  if (!pack && data.currency) txt(label("currency") + "   " + data.currency, left + 8, y + 15, 8, false, muted);
  for (const [key, value] of amounts) {
    txt(key!, right - 204, y, 8.5, false, muted);
    txt(value!, right - 8, y, 9, false, ink, "right");
    y += 16;
  }
  if (!pack && data.totalAmount != null) {
    rect(right - 214, y - 10, 214, 28, blue);
    txt(label("total"), right - 204, y + 8, 9, true, white);
    txt([data.totalAmount, data.currency].filter(Boolean).join(" "), right - 8, y + 8, 10.5, true, white, "right");
  }
  y += 37;
  function paragraph(title: string, note: string) {
    const rows = note.split(/\r?\n/).flatMap((v) => wrap(v, width - 26, 9));
    reserve(42);
    if (title) {
      txt(title, left + 8, y, 8, true, blue);
      y += 15;
    }
    for (const v of rows) {
      ensure(15);
      txt(v, left + 8, y, 9, false, ink);
      y += 13;
    }
    y += 8;
  }
  if (!pack && !priced && data.totalAmount == null) paragraph("", label("priceNote"));
  if (data.note) paragraph(copy.notes, data.note);
  const c = data.company;
  // Origine réelle des marchandises et destination de l'acheteur : deux champs
  // distincts du pays du vendeur. Un champ inconnu est rendu par un tiret
  // explicite, jamais par un pays deviné.
  const field = (name: string, v?: string | null) =>
    name + "  ·  " + ((v ?? "").trim() || "—");
  const trade = [
    field(copy.origin, c?.origin),
    field(copy.destination, data.customerCountry),
    ...(!pack && c ? [field("Incoterm", c.incoterm), field(copy.payment, c.payment)] : []),
  ];
  const bank = pack
    ? []
    : [
        field(copy.beneficiary, c?.beneficiary),
        field(copy.bank, c?.bank),
        field("IBAN", c?.iban),
        field("SWIFT / BIC", c?.swift),
      ];
  panels(
    copy.title,
    pack ? copy.address : copy.bank,
    trade,
    pack ? [c?.legalName, c?.address, sellerCountry, c?.email, c?.phone] : bank,
  );
  if (!pack && c?.notes) paragraph(copy.notes, c.notes);
  if (data.signatory) {
    const s = data.signatory;
    // La marque de signature commence à x=281 : le texte du signataire est
    // replié sur la largeur libre (273 - 3), comme les panneaux, pour ne
    // jamais passer sous l'image.
    const rows = [...wrap(s.name, 273, 10, true), ...wrap(s.position, 273, 9, false)];
    const h = Math.max(90, 42 + rows.length * 13);
    reserve(h);
    rect(left, y, width, 1, "#B5C9DE");
    txt(copy.authorized, left + 8, y + 18, 8, true, blue);
    rows.forEach((v, i) => txt(v, left + 8, y + 36 + i * 13, i ? 9 : 10, !i, navy));
    if (s.signature) page.push({ t: "mark", image: s.signature, x: 281, y: y + 7, w: 147, h: 74 });
    if (s.stamp) page.push({ t: "mark", image: s.stamp, x: 439, y: y + 6, w: 118, h: 78 });
    y += h;
  }
  if (data.status && !titles[data.status] && !pack)
    paragraph(label("status"), orderStatusLabel(locale, data.status));
  pages.forEach((current, i) => {
    page = current;
    rect(left, 768, width, 1, "#B5C9DE");
    const fit = (v: string, w: number) => {
      doc.setFont("Semel", "bold").setFontSize(7.5);
      return Math.min(7.4, (7.4 * w) / Math.max(1, doc.getTextWidth(v)));
    };
    txt(seller.legalName, left, 783, fit(seller.legalName, 463), true, navy);
    txt(i + 1 + " / " + pages.length, right, 783, 8, true, navy, "right");
    const tax = c
      ? [c.taxOffice, c.taxNumber, c.ncage && "NCAGE " + c.ncage].filter(Boolean).join(" · ")
      : label("taxLine");
    const contact = [seller.email, seller.phone].filter(Boolean).join("   ·   ");
    txt(tax, left, 796, fit(tax, 258), false, muted);
    txt(contact, right, 796, fit(contact, 260), false, muted, "right");
    const footer = pack ? seller.address : label("footer");
    txt(footer, left, 811, fit(footer, width), false, muted);
  });
  return pages;
}

function drawMark(doc: jsPDF, image: string, x: number, y: number, w: number, h: number) {
  const properties = doc.getImageProperties(image);
  const scale = Math.min(w / properties.width, h / properties.height);
  const mw = properties.width * scale,
    mh = properties.height * scale;
  doc.addImage(image, "JPEG", x + (w - mw) / 2, y + (h - mh) / 2, mw, mh);
}

export function buildInvoicePdf(data: InvoiceData): Buffer {
  const doc = documentPdf();
  const pages = buildInvoicePages(data, doc);
  pages.forEach((blocks, i) => {
    if (i) doc.addPage();
    for (const b of blocks) {
      if (b.t === "rect") doc.setFillColor(b.color).rect(b.x, b.y, b.w, b.h, "F");
      else if (b.t === "logo") doc.addImage(logo, "PNG", left, 45, 56, 35.7, "semel");
      else if (b.t === "mark") drawMark(doc, b.image, b.x, b.y, b.w, b.h);
      else
        doc
          .setFont("Semel", b.bold ? "bold" : "normal")
          .setTextColor(b.color)
          .setFontSize(b.size)
          .text(b.text, b.x, b.y, { align: b.align });
    }
  });
  return Buffer.from(doc.output("arraybuffer"));
}

/** Append a receipt to the exact version accepted. Never re-render old seller
 * marks or banking information from the current account settings. */
export async function acceptedCopy(
  original: string,
  receipt: {
    name: string;
    number: string;
    date: Date;
    locale: string;
    images: SigningImages;
    lines: Array<{ productCode: string; quantity: number }>;
  },
) {
  const { PDFDocument } = await import("pdf-lib");
  const source = await PDFDocument.load(Buffer.from(original, "base64"));
  const doc = documentPdf(),
    copy = documentCopy(receipt.locale);
  let y = 0;
  function head() {
    doc.setFillColor(navy).rect(left, 32, width, 3, "F");
    doc.addImage(logo, "PNG", left, 52, 56, 35.7, "semel");
    doc
      .setFont("Semel", "bold")
      .setTextColor(navy)
      .setFontSize(16)
      .text(copy.accepted, right, 67, { align: "right" });
    doc.setTextColor(blue).setFontSize(10).text(receipt.number, right, 86, { align: "right" });
    doc.setFontSize(9).text(copy.items, left, 120);
    y = 139;
  }
  head();
  function reserve(h: number) {
    if (y + h > 782) {
      doc.addPage();
      head();
    }
  }
  doc.setFont("Semel", "normal").setFontSize(10);
  for (const l of receipt.lines) {
    const rows = doc.splitTextToSize(l.productCode + "   ×   " + l.quantity, width - 16) as string[];
    for (const row of rows) {
      reserve(19);
      doc
        .setTextColor(ink)
        .setFont("Semel", "normal")
        .setFontSize(10)
        .text(row, left + 6, y);
      y += 18;
    }
  }
  reserve(190);
  doc.setFillColor("#EFF5FC").rect(left, y, width, 69, "F");
  doc
    .setFont("Semel", "bold")
    .setFontSize(9)
    .setTextColor(blue)
    .text(copy.acceptedBy, left + 9, y + 16);
  doc.setFontSize(8).text(receipt.date.toISOString(), right - 10, y + 16, { align: "right" });
  doc
    .setFontSize(9)
    .setTextColor(navy)
    .text(doc.splitTextToSize(receipt.name, width - 25), left + 9, y + 34);
  if (receipt.images.signature) drawMark(doc, receipt.images.signature, left + 15, y + 76, 213, 108);
  if (receipt.images.stamp) drawMark(doc, receipt.images.stamp, right - 215, y + 76, 180, 108);
  const annex = await PDFDocument.load(doc.output("arraybuffer"));
  const pages = await source.copyPages(annex, annex.getPageIndices());
  pages.forEach((page) => source.addPage(page));
  return Buffer.from(await source.save()).toString("base64");
}

export function invoiceFilename(reference: string): string {
  const prefix = /^(PF|PRO)-/.test(reference)
    ? "proforma"
    : /^OFF-/.test(reference)
      ? "quotation"
      : /^FAC-/.test(reference)
        ? "commercial-invoice"
        : "facture";
  return prefix + "-" + reference.replace(/[^A-Za-z0-9-]/g, "") + ".pdf";
}

export { returnKindLabel };
