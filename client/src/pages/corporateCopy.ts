// ── Contenu éditorial de la page Entreprise (`/kurumsal`) ───────────────────
// Dictionnaire LOCAL, dédié à cette seule page : les six langues sont écrites
// ici, sans toucher aux dictionnaires globaux (`client/src/i18n/`).
// Chaque entrée est un `Tri` complet (tr · fr · ar · en · ru · uk) : aucune
// langue ne retombe sur une autre, et `Corporate.test.tsx` le vérifie.
//
// Les textes déjà portés par le dictionnaire global (`pos.*`, `corp.*`, `cta.*`)
// restent lus par la page : ils sont éditables dans Admin → Contenu du site.
// Ici ne vivent que les libellés que cette page ajoute.
import type { Locale } from "@/i18n/dictionary";

/** Une entrée par langue. */
export type Tri = Record<Locale, string>;
export const T = (tr: string, fr: string, ar: string, en: string, ru: string, uk: string): Tri => ({ tr, fr, ar, en, ru, uk });

/** Libellés propres à cette page, dans les six langues. */
export const COPY = {
  /** Bannière : ce que fait l'entreprise, dit dès le premier écran. */
  heroKicker: T(
    "Konya'da imalat · parça üretimi ve satışı",
    "Fabrication et vente de pièces · Konya",
    "تصنيع وبيع القطع · قونية",
    "Manufacturing and sale of parts · Konya",
    "Производство и продажа деталей · Конья",
    "Виробництво і продаж деталей · Конья",
  ),
  heroTitle1: T(
    "Parça üretiyor,",
    "Nous fabriquons",
    "نصنع القطع",
    "We manufacture",
    "Мы производим",
    "Ми виготовляємо",
  ),
  heroTitle2: T(
    "satıyoruz.",
    "et vendons des pièces.",
    "ونبيعها.",
    "and sell parts.",
    "и продаём детали.",
    "та продаємо деталі.",
  ),
  heroLead: T(
    "Semel Savunma, askerî araçların bakım ve yenileme projeleri için mekanik, hidrolik ve elektromekanik parçalar üretir ve satar. Üretim, tedarik ve Ar-Ge aynı çatı altında yürütülür.",
    "Semel Savunma fabrique et vend des pièces mécaniques, hydrauliques et électromécaniques pour les projets de maintenance et de rénovation des véhicules militaires. Production, approvisionnement et R&D sont menés sous le même toit.",
    "تصنع Semel Savunma وتبيع قطعًا ميكانيكية وهيدروليكية وكهروميكانيكية لمشاريع صيانة وتجديد المركبات العسكرية. يُدار الإنتاج والتوريد والبحث والتطوير تحت سقف واحد.",
    "Semel Savunma manufactures and sells mechanical, hydraulic and electromechanical parts for military vehicle maintenance and refurbishment projects. Production, sourcing and R&D are run under one roof.",
    "Semel Savunma производит и продаёт механические, гидравлические и электромеханические детали для проектов обслуживания и ремонта военной техники. Производство, снабжение и НИОКР ведутся в одной компании.",
    "Semel Savunma виготовляє та продає механічні, гідравлічні й електромеханічні деталі для проєктів обслуговування та ремонту військової техніки. Виробництво, постачання й дослідження ведуться в одній компанії.",
  ),
  heroCtaCatalogue: T(
    "Kataloğa erişim",
    "Accéder au catalogue",
    "الوصول إلى الكتالوج",
    "Access the catalogue",
    "Открыть каталог",
    "Відкрити каталог",
  ),
  heroCtaQuote: T(
    "Teklif talebi",
    "Demande de devis",
    "طلب عرض سعر",
    "Request a quote",
    "Запросить предложение",
    "Запит пропозиції",
  ),

  /** Sommaire. */
  jumpProcess: T(
    "Üretim ve satış süreci",
    "Étapes de fabrication",
    "مراحل التصنيع",
    "Manufacturing steps",
    "Этапы производства",
    "Етапи виробництва",
  ),
  jumpKnowHow: T(
    "Bilgi ve deneyim",
    "Savoir-faire",
    "الخبرة والمهارة",
    "Know-how",
    "Компетенции",
    "Досвід і майстерність",
  ),

  /** Section 03 — étapes. */
  processEyebrow: T(
    "03 — Üretim ve satış süreci",
    "03 — Étapes de fabrication",
    "٠٣ — مراحل التصنيع",
    "03 — Manufacturing steps",
    "03 — Этапы производства",
    "03 — Етапи виробництва",
  ),
  processTitle: T(
    "Talepten teslimata kadar izlenen yol.",
    "Le parcours, de la demande à la livraison.",
    "المسار من الطلب إلى التسليم.",
    "The path from request to delivery.",
    "Путь от запроса до поставки.",
    "Шлях від запиту до доставки.",
  ),
  processLead: T(
    "Her parça, kimliği doğrulanmadan ve kapsamı birlikte netleştirilmeden üretime alınmaz.",
    "Aucune pièce n'entre en production avant que son identité soit vérifiée et le périmètre arrêté ensemble.",
    "لا تدخل أي قطعة الإنتاج قبل التحقق من هويتها وتحديد النطاق معًا.",
    "No part enters production before its identity is verified and the scope agreed together.",
    "Ни одна деталь не идёт в производство, пока не подтверждена её идентичность и не согласован объём.",
    "Жодна деталь не потрапляє у виробництво, доки не підтверджено її ідентичність і не узгоджено обсяг.",
  ),
  step1Title: T(
    "Talebi tanımlama",
    "Définir la demande",
    "تحديد الطلب",
    "Define the request",
    "Сформулировать запрос",
    "Визначити запит",
  ),
  step1Body: T(
    "NSN / P/N, kullanım yeri, miktar ve varsa teknik doküman.",
    "NSN / P/N, usage, quantité et, si disponible, dossier technique.",
    "NSN / P/N، مكان الاستخدام، الكمية والوثائق الفنية إن وُجدت.",
    "NSN / P/N, intended use, quantity and, if available, technical documentation.",
    "NSN / P/N, назначение, количество и, при наличии, техническая документация.",
    "NSN / P/N, призначення, кількість і, за наявності, технічна документація.",
  ),
  step2Title: T(
    "Kimlik doğrulama",
    "Vérifier l'identité",
    "التحقق من الهوية",
    "Verify the identity",
    "Проверить идентичность",
    "Перевірити ідентичність",
  ),
  step2Body: T(
    "Parça kimliği; NSN, P/N, üretici ve revizyon bilgileriyle doğrulanır.",
    "L'identité de la pièce est vérifiée : NSN, P/N, fabricant, révision.",
    "تُتحقَّق هوية القطعة من خلال NSN ورقم القطعة والمصنّع والمراجعة.",
    "Part identity is checked: NSN, P/N, manufacturer, revision.",
    "Идентичность детали проверяется по NSN, P/N, производителю и ревизии.",
    "Ідентичність деталі перевіряють за NSN, P/N, виробником і ревізією.",
  ),
  step3Title: T(
    "Kapsam ve teklif",
    "Chiffrer le périmètre",
    "تحديد النطاق والعرض",
    "Scope and quotation",
    "Объём и предложение",
    "Обсяг і пропозиція",
  ),
  step3Body: T(
    "Teklif kapsamı, belge gereklilikleri ve teslimat beklentileri birlikte belirlenir.",
    "Périmètre, exigences documentaires et attentes de livraison sont définis ensemble.",
    "يُحدَّد نطاق العرض ومتطلبات الوثائق وتوقعات التسليم بالتشاور.",
    "Scope, documentation requirements and delivery expectations are agreed together.",
    "Объём, требования к документации и сроки поставки согласуются совместно.",
    "Обсяг, вимоги до документації й терміни постачання узгоджують разом.",
  ),
  step4Title: T(
    "Üretim veya tedarik",
    "Fabriquer ou approvisionner",
    "التصنيع أو التوريد",
    "Manufacture or source",
    "Изготовить или закупить",
    "Виготовити або закупити",
  ),
  step4Body: T(
    "Parça kendi imkânlarımızla üretilir ya da yurt içi ve yurt dışı tedarik kanallarıyla sağlanır.",
    "La pièce est fabriquée dans nos moyens ou obtenue par nos canaux d'approvisionnement en Turquie et à l'international.",
    "تُصنَّع القطعة بوسائلنا أو تُوفَّر عبر قنوات التوريد المحلية والدولية.",
    "The part is made with our own means or obtained through our domestic and international sourcing channels.",
    "Деталь изготавливается нашими средствами или поставляется через внутренние и международные каналы закупок.",
    "Деталь виготовляють власними засобами або отримують через внутрішні та міжнародні канали закупівель.",
  ),
  step5Title: T(
    "Teslimat",
    "Livrer",
    "التسليم",
    "Deliver",
    "Поставить",
    "Доставити",
  ),
  step5Body: T(
    "Teslim beklentileri ve belge gereklilikleri teklifte belirlendiği şekilde karşılanır.",
    "Les attentes de livraison et les exigences documentaires sont tenues telles qu'arrêtées dans l'offre.",
    "تُستوفى توقعات التسليم ومتطلبات الوثائق كما حُدِّدت في العرض.",
    "Delivery expectations and documentation requirements are met as set out in the offer.",
    "Условия поставки и требования к документации выполняются так, как согласовано в предложении.",
    "Умови постачання й вимоги до документації виконують так, як узгоджено в пропозиції.",
  ),

  /** Section 04 — savoir-faire (visuels). */
  knowEyebrow: T(
    "04 — Bilgi ve deneyim",
    "04 — Savoir-faire",
    "٠٤ — الخبرة والمهارة",
    "04 — Know-how",
    "04 — Компетенции",
    "04 — Досвід і майстерність",
  ),
  knowTitle: T(
    "Atölyeden parçaya.",
    "De l'atelier à la pièce.",
    "من الورشة إلى القطعة.",
    "From the workshop to the part.",
    "От мастерской до детали.",
    "Від майстерні до деталі.",
  ),
  knowLead: T(
    "Üretim, tedarik, Ar-Ge ve kontrol aynı disiplinle yürütülür.",
    "Production, approvisionnement, R&D et contrôle suivent la même discipline.",
    "يُدار الإنتاج والتوريد والبحث والتطوير والفحص بالانضباط نفسه.",
    "Production, sourcing, R&D and inspection follow the same discipline.",
    "Производство, снабжение, НИОКР и контроль ведутся с одинаковой дисциплиной.",
    "Виробництво, постачання, дослідження й контроль ведуть з однаковою дисципліною.",
  ),
  craft1Title: T(
    "İşleme",
    "Usinage",
    "التشغيل",
    "Machining",
    "Механообработка",
    "Механообробка",
  ),
  craft1Body: T(
    "Teknik resim ve numuneye dayalı mekanik parça üretimi.",
    "Production de pièces mécaniques sur plan ou sur échantillon.",
    "إنتاج قطع ميكانيكية وفق الرسم الفني أو العيّنة.",
    "Mechanical parts made to drawings or from samples.",
    "Механические детали по чертежу или по образцу.",
    "Механічні деталі за кресленням або за зразком.",
  ),
  craft2Title: T(
    "Hidrolik gruplar",
    "Groupes hydrauliques",
    "المجموعات الهيدروليكية",
    "Hydraulic groups",
    "Гидравлические узлы",
    "Гідравлічні вузли",
  ),
  craft2Body: T(
    "Araç hidrolik sistemlerine yönelik parça ve alt montajlar.",
    "Pièces et sous-ensembles pour les systèmes hydrauliques des véhicules.",
    "قطع ومجموعات فرعية للأنظمة الهيدروليكية للمركبات.",
    "Parts and sub-assemblies for vehicle hydraulic systems.",
    "Детали и узлы для гидравлических систем техники.",
    "Деталі й вузли для гідравлічних систем техніки.",
  ),
  craft3Title: T(
    "Tedarik",
    "Approvisionnement",
    "التوريد",
    "Sourcing",
    "Снабжение",
    "Постачання",
  ),
  craft3Body: T(
    "Yurt içi ve yurt dışı kanallarla parça ve malzeme temini.",
    "Pièces et matériels obtenus par nos canaux en Turquie et à l'international.",
    "توفير القطع والمواد عبر قنوات محلية ودولية.",
    "Parts and materials obtained through our channels in Turkey and abroad.",
    "Детали и материалы, получаемые через наши каналы в Турции и за рубежом.",
    "Деталі й матеріали, які отримуємо через наші канали в Туреччині та за кордоном.",
  ),
  craft4Title: T(
    "Ölçüm ve kontrol",
    "Mesure et contrôle",
    "القياس والفحص",
    "Measurement and inspection",
    "Измерение и контроль",
    "Вимірювання й контроль",
  ),
  craft4Body: T(
    "Parçanın teknik gerekliliklere uygunluğu ölçümle değerlendirilir.",
    "La conformité de la pièce aux exigences techniques est évaluée par la mesure.",
    "تُقيَّم مطابقة القطعة للمتطلبات الفنية بالقياس.",
    "Conformity of the part to the technical requirements is assessed by measurement.",
    "Соответствие детали техническим требованиям оценивается измерением.",
    "Відповідність деталі технічним вимогам оцінюють вимірюванням.",
  ),

  /** Bandeau de chiffres : libellés (les valeurs viennent du CMS/dictionnaire). */
  factSince: T("Kuruluş", "Création", "التأسيس", "Founded", "Основана", "Засновано"),
  factWhere: T("Merkez", "Siège", "المقر", "Head office", "Штаб-квартира", "Штаб-квартира"),
  factNcage: T("NCAGE kodu", "Code NCAGE", "رمز NCAGE", "NCAGE code", "Код NCAGE", "Код NCAGE"),
  factIso: T("ISO belgeleri", "Certifications ISO", "شهادات ISO", "ISO certifications", "Сертификаты ISO", "Сертифікати ISO"),

  /** Bloc identité / contact. */
  contactTitle: T(
    "Künye ve iletişim",
    "Identité et contact",
    "الهوية والتواصل",
    "Identity and contact",
    "Реквизиты и контакт",
    "Реквізити й контакт",
  ),
  taxOffice: T(
    "Vergi dairesi",
    "Bureau des impôts",
    "مكتب الضرائب",
    "Tax office",
    "Налоговая инспекция",
    "Податкова інспекція",
  ),
} satisfies Record<string, Tri>;
