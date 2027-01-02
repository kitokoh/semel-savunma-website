import { ExternalLink, FileSearch, Scale, History } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { AdminShell } from "./AdminDashboard";
import {
  DEFENSE_PARTS_DEMO, DEFENSE_PARTS_HINTS, DEFENSE_PARTS_REVIEW_STATES, DEFENSE_PARTS_SOURCES,
  checkDefenseNsn, compareDefenseReferences, normalizeDefenseNsn, defensePartsAccountKey, defensePartsDateLabel, defensePartsDecisionLabel,
  defensePartsSourceLabel, defensePartsStateLabel,
  readDefensePartsProgress, setDefensePartsProgress,
  readDefenseDecisions, appendDefenseDecision,
  type DefensePartsProgress, type DefensePartsReviewState, type DefenseDecisionEntry,
} from "./defense-parts-prospecting";

const COPY = {
  fr: {
    title: "Veille · pièces détachées de défense",
    targetLabel: "NSN demandé",
    foundLabel: "NSN relevé à la source",
    same: "Les numéros concordent. Vérifiez la source avant de valider.",
    different: "Numéros différents. Vérifiez les chiffres ou mettez la référence en attente.",
    instructions: "Saisissez le NSN demandé et celui relevé à la source.",
    preview: "Aperçu de la source",
    choose: "Choisir cette source",
    intro: "Consultez une source, comparez deux NSN, décidez localement. Aucun prospect n’est créé ici.",
    local: "Le suivi concerne les sources, pas leurs membres. Il reste dans ce navigateur, pour ce compte. Aucun contact importé, aucun message envoyé.",
    officialDatabase: "Base de données officielle", officialAgency: "Agence officielle",
    open: "Ouvrir la source", filter: "État du suivi", all: "Toutes les sources", status: "Suivi",
    empty: "Aucune source dans cet état.", storageError: "Le suivi local est indisponible. La modification n’a pas été enregistrée.",
    nsnTitle: "Qualification NSN",
    nsnLabel: "Numéro de stock (NSN)", nsnCheck: "Vérifier", nsnValid: "Format NSN valide", nsnInvalid: "Format NSN invalide (attendu : NNNN-NN-NNN-NNNN).",
    hints: "Repères de recherche",
    dashboard: "Tableau de bord",
    dashSources: "Sources suivies", dashReviewed: "Sources consultées", dashPending: "À consulter", dashDecisions: "Décisions humaines",
    decisionTitle: "Décision humaine sur une référence",
    decisionHelp: "Vérifiez le numéro avant de décider. Le catalogue reste inchangé.",
    decisionSource: "Source", decisionValidate: "Valider", decisionReject: "Rejeter", decisionHold: "Mettre en attente",
    decisionSaved: "Décision enregistrée.", decisionInvalid: "Saisissez un NSN valide avant de décider.",
    decisionHistory: "Historique des décisions", decisionEmpty: "Aucune décision enregistrée pour le moment.",
    decisionNote: "La publication d’une fiche exige une confirmation distincte dans le catalogue.",
    guideShow: "Afficher le guide", guideHide: "Masquer le guide",
    guideTitle: "Guide du choix de la source",
    guideIntro: "Trois étapes, sans envoi : choisir une source, comparer deux NSN, prendre une décision locale.",
    step1Title: "1. Choisir la source", step1Body: "Choisissez une source officielle approuvée. L’aperçu indique son domaine avant toute consultation ; aucune liste n’est importée.",
    step2Title: "2. Comparer deux NSN", step2Body: "Saisissez le NSN demandé puis celui relevé à la source. Format attendu : NNNN-NN-NNN-NNNN. Seuls les deux numéros sont comparés, jamais une compatibilité ou une disponibilité.",
    step3Title: "3. Décider localement", step3Body: "Valider n’est possible que si les numéros concordent. La décision reste dans ce navigateur ; elle ne publie aucune fiche et n’ajoute aucun client.",
    demoStart: "Essayer avec un exemple fictif",
    demoNote: "Exemple local : deux numéros fictifs qui concordent. Aucune décision enregistrée, aucun envoi.",
    demoApplied: "Exemple chargé : les deux numéros concordent. Aucune décision enregistrée.",
  },
  en: {
    title: "Watch · defense spare parts",
    targetLabel: "Requested NSN",
    foundLabel: "NSN found at source",
    same: "The numbers match. Check the source before approval.",
    different: "Different numbers. Check the digits or put the reference on hold.",
    instructions: "Enter the requested NSN and the one found at source.",
    preview: "Source preview",
    choose: "Choose this source",
    intro: "Check a source, compare two NSNs, decide locally. No prospects are created here.",
    local: "Tracking applies to sources, not their members. It stays in this browser for this account. No contact imported, no message sent.",
    officialDatabase: "Official database", officialAgency: "Official agency",
    open: "Open source", filter: "Review status", all: "All sources", status: "Tracking",
    empty: "No sources in this state.", storageError: "Local tracking is unavailable. The change was not saved.",
    nsnTitle: "NSN qualification",
    nsnLabel: "Stock number (NSN)", nsnCheck: "Check", nsnValid: "Valid NSN format", nsnInvalid: "Invalid NSN format (expected NNNN-NN-NNN-NNNN).",
    hints: "Search hints",
    dashboard: "Dashboard",
    dashSources: "sources tracked", dashReviewed: "sources reviewed", dashPending: "to review", dashDecisions: "human decisions",
    decisionTitle: "Human decision on a reference",
    decisionHelp: "Check the number before deciding. The catalogue stays unchanged.",
    decisionSource: "Source", decisionValidate: "Validate", decisionReject: "Reject", decisionHold: "Put on hold",
    decisionSaved: "Decision saved.", decisionInvalid: "Enter a valid NSN before deciding.",
    decisionHistory: "Decision history", decisionEmpty: "No decision recorded yet.",
    decisionNote: "A human validation publishes nothing automatically: any product publication is still confirmed by a human.",
    guideShow: "Show the guide", guideHide: "Hide the guide",
    guideTitle: "Source choice guide",
    guideIntro: "Three steps, no sending: pick a source, compare two NSNs, take a local decision.",
    step1Title: "1. Pick a source", step1Body: "Pick an approved official source. The preview shows its domain before you look; no list is imported.",
    step2Title: "2. Compare two NSNs", step2Body: "Enter the requested NSN, then the one found at source. Expected format: NNNN-NN-NNN-NNNN. Only the two numbers are compared, never compatibility or availability.",
    step3Title: "3. Decide locally", step3Body: "Approval is only possible when the numbers match. The decision stays in this browser; it publishes no record and adds no client.",
    demoStart: "Try with a fictional example",
    demoNote: "Local example: two fictional matching numbers. No decision saved, nothing sent.",
    demoApplied: "Example loaded: both numbers match. No decision saved.",
  },
  tr: {
    title: "Takip · savunma yedek parçaları",
    targetLabel: "Aranan NSN",
    foundLabel: "Kaynakta görülen NSN",
    same: "Numaralar aynı. Onaylamadan önce kaynağı doğrulayın.",
    different: "Numaralar farklı. Rakamları kontrol edin veya kaydı beklemeye alın.",
    instructions: "Aranan NSN ile kaynakta bulunan NSN’yi girin.",
    preview: "Kaynak önizlemesi",
    choose: "Bu kaynağı seç",
    intro: "Bir kaynağı inceleyin, iki NSN karşılaştırın, yerel karar verin. Burada hiçbir aday oluşturulmaz.",
    local: "Takip, üyelere değil kaynaklara aittir. Bu hesap için yalnızca bu tarayıcıda kalır. Kişi aktarılmaz, mesaj gönderilmez.",
    officialDatabase: "Resmî veri tabanı", officialAgency: "Resmî kurum",
    open: "Kaynağı aç", filter: "İnceleme durumu", all: "Tüm kaynaklar", status: "Takip",
    empty: "Bu durumda kaynak yok.", storageError: "Yerel takip kullanılamıyor. Değişiklik kaydedilmedi.",
    nsnTitle: "NSN doğrulaması",
    nsnLabel: "Stok numarası (NSN)", nsnCheck: "Denetle", nsnValid: "Geçerli NSN biçimi", nsnInvalid: "Geçersiz NSN biçimi (beklenen: NNNN-NN-NNN-NNNN).",
    hints: "Arama ipuçları",
    dashboard: "Gösterge paneli",
    dashSources: "izlenen kaynak", dashReviewed: "incelenen kaynak", dashPending: "incelenecek", dashDecisions: "insan kararı",
    decisionTitle: "Bir referans için insan kararı",
    decisionHelp: "Karar vermeden önce numarayı doğrulayın. Katalog değişmez.",
    decisionSource: "Kaynak", decisionValidate: "Onayla", decisionReject: "Reddet", decisionHold: "Beklemeye al",
    decisionSaved: "Karar kaydedildi.", decisionInvalid: "Karar vermeden önce geçerli bir NSN girin.",
    decisionHistory: "Karar geçmişi", decisionEmpty: "Henüz kayıtlı karar yok.",
    decisionNote: "İnsan onayı hiçbir şeyi otomatik yayımlamaz: her ürün yayını yine bir insan tarafından onaylanır.",
    guideShow: "Rehberi göster", guideHide: "Rehberi gizle",
    guideTitle: "Kaynak seçimi rehberi",
    guideIntro: "Üç adım, gönderim yok: kaynak seç, iki NSN karşılaştır, yerel karar ver.",
    step1Title: "1. Kaynağı seç", step1Body: "Onaylı resmî bir kaynak seçin. Önizleme, bakmadan önce alan adını gösterir; hiçbir liste aktarılmaz.",
    step2Title: "2. İki NSN karşılaştır", step2Body: "Önce istenen NSN’yi, sonra kaynakta bulunanı girin. Beklenen biçim: NNNN-NN-NNN-NNNN. Yalnızca iki numara karşılaştırılır; uyumluluk ya da stok değil.",
    step3Title: "3. Yerel karar ver", step3Body: "Onay yalnızca numaralar aynıysa mümkündür. Karar bu tarayıcıda kalır; hiçbir kaydı yayımlamaz ve müşteri eklemez.",
    demoStart: "Kurgusal bir örnekle dene",
    demoNote: "Yerel örnek: eşleşen iki kurgusal numara. Karar kaydedilmez, hiçbir şey gönderilmez.",
    demoApplied: "Örnek yüklendi: iki numara da eşleşiyor. Karar kaydedilmedi.",
  },
  ar: {
    title: "المتابعة · قطع غيار الدفاع",
    targetLabel: "رقم NSN المطلوب",
    foundLabel: "رقم NSN الوارد في المصدر",
    same: "الرقمان متطابقان. تحقّق من المصدر قبل الموافقة.",
    different: "الرقمان مختلفان. راجع الأرقام أو ضع المرجع قيد الانتظار.",
    instructions: "أدخل رقم NSN المطلوب والرقم الوارد في المصدر.",
    preview: "معاينة المصدر",
    choose: "اختيار هذا المصدر",
    intro: "راجع المصدر، قارن رقمَي NSN، واتخذ قرارًا محليًا. لا يُنشأ أي مرشح هنا.",
    local: "تتم متابعة المصادر لا أعضائها. تبقى في هذا المتصفح لهذا الحساب. لا تُستورد جهات اتصال ولا تُرسل رسائل.",
    officialDatabase: "قاعدة بيانات رسمية", officialAgency: "جهة رسمية",
    open: "فتح المصدر", filter: "حالة المراجعة", all: "جميع المصادر", status: "المتابعة",
    empty: "لا توجد مصادر بهذه الحالة.", storageError: "المتابعة المحلية غير متاحة. لم يُحفظ التغيير.",
    nsnTitle: "التحقق من NSN",
    nsnLabel: "رقم المخزون (NSN)", nsnCheck: "تحقق", nsnValid: "صيغة NSN صحيحة", nsnInvalid: "صيغة NSN غير صحيحة (المتوقع: NNNN-NN-NNN-NNNN).",
    hints: "إرشادات البحث",
    dashboard: "لوحة المعلومات",
    dashSources: "مصادر متابَعة", dashReviewed: "مصادر تمت مراجعتها", dashPending: "بانتظار المراجعة", dashDecisions: "قرارات بشرية",
    decisionTitle: "قرار بشري على مرجع",
    decisionHelp: "تحقّق من الرقم قبل القرار. يبقى الكتالوج دون تغيير.",
    decisionSource: "المصدر", decisionValidate: "موافقة", decisionReject: "رفض", decisionHold: "وضع في الانتظار",
    decisionSaved: "تم حفظ القرار.", decisionInvalid: "أدخل رقم NSN صالحًا قبل اتخاذ القرار.",
    decisionHistory: "سجل القرارات", decisionEmpty: "لا توجد قرارات مسجلة بعد.",
    decisionNote: "الموافقة البشرية لا تنشر شيئًا تلقائيًا: كل نشر لمنتج يبقى مؤكدًا من إنسان.",
    guideShow: "إظهار الدليل", guideHide: "إخفاء الدليل",
    guideTitle: "دليل اختيار المصدر",
    guideIntro: "ثلاث خطوات دون إرسال: اختر مصدرًا، قارن رقمَي NSN، ثم اتخذ قرارًا محليًا.",
    step1Title: "١. اختيار المصدر", step1Body: "اختر مصدرًا رسميًا معتمدًا. تُظهر المعاينة نطاقه قبل الاطلاع؛ لا تُستورد أي قائمة.",
    step2Title: "٢. مقارنة رقمَي NSN", step2Body: "أدخل NSN المطلوب ثم الرقم الوارد في المصدر. الصيغة المطلوبة: NNNN-NN-NNN-NNNN. تُقارن الأرقام فقط، لا التوافق ولا التوفر.",
    step3Title: "٣. قرار محلي", step3Body: "الموافقة ممكنة فقط عند تطابق الرقمين. يبقى القرار في هذا المتصفح؛ لا ينشر أي بطاقة ولا يضيف عميلًا.",
    demoStart: "جرّب بمثال خيالي",
    demoNote: "مثال محلي: رقمان خياليان متطابقان. لا يُحفظ أي قرار ولا يُرسل شيء.",
    demoApplied: "تم تحميل المثال: الرقمان متطابقان. لم يُحفظ أي قرار.",
  },
  ru: {
    title: "Мониторинг · запчасти для обороны",
    targetLabel: "Искомый NSN",
    foundLabel: "NSN из источника",
    same: "Номера совпадают. Проверьте источник перед подтверждением.",
    different: "Номера различаются. Проверьте цифры или отложите решение.",
    instructions: "Введите искомый NSN и номер из источника.",
    preview: "Обзор источника",
    choose: "Выбрать источник",
    intro: "Откройте источник, сравните два NSN, решите локально. Кандидаты здесь не создаются.",
    local: "Отслеживаются источники, а не их участники. Данные хранятся в этом браузере для этой учётной записи. Контакты не импортируются, сообщения не отправляются.",
    officialDatabase: "Официальная база данных", officialAgency: "Официальное агентство",
    open: "Открыть источник", filter: "Статус проверки", all: "Все источники", status: "Отслеживание",
    empty: "Нет источников с таким статусом.", storageError: "Локальное отслеживание недоступно. Изменение не сохранено.",
    nsnTitle: "Проверка NSN",
    nsnLabel: "Складской номер (NSN)", nsnCheck: "Проверить", nsnValid: "Формат NSN верный", nsnInvalid: "Неверный формат NSN (ожидается NNNN-NN-NNN-NNNN).",
    hints: "Подсказки для поиска",
    dashboard: "Панель",
    dashSources: "отслеживаемых источников", dashReviewed: "проверенных источников", dashPending: "к проверке", dashDecisions: "решений человека",
    decisionTitle: "Решение человека по позиции",
    decisionHelp: "Проверьте номер перед решением. Каталог не меняется.",
    decisionSource: "Источник", decisionValidate: "Утвердить", decisionReject: "Отклонить", decisionHold: "Отложить",
    decisionSaved: "Решение сохранено.", decisionInvalid: "Введите корректный NSN перед решением.",
    decisionHistory: "История решений", decisionEmpty: "Решений пока нет.",
    decisionNote: "Решение человека ничего не публикует автоматически: любая публикация товара подтверждается человеком.",
    guideShow: "Показать руководство", guideHide: "Скрыть руководство",
    guideTitle: "Руководство по выбору источника",
    guideIntro: "Три шага, без отправки: выбрать источник, сравнить два NSN, принять локальное решение.",
    step1Title: "1. Выбрать источник", step1Body: "Выберите утверждённый официальный источник. Обзор показывает его домен до просмотра; никакой список не импортируется.",
    step2Title: "2. Сравнить два NSN", step2Body: "Введите искомый NSN, затем найденный в источнике. Ожидаемый формат: NNNN-NN-NNN-NNNN. Сравниваются только номера, не совместимость и не наличие.",
    step3Title: "3. Решить локально", step3Body: "Утвердить можно только при совпадении номеров. Решение остаётся в этом браузере; оно не публикует карточку и не добавляет клиента.",
    demoStart: "Попробовать на вымышленном примере",
    demoNote: "Локальный пример: два вымышленных совпадающих номера. Решение не сохраняется, ничего не отправляется.",
    demoApplied: "Пример загружен: оба номера совпадают. Решение не сохранено.",
  },
  uk: {
    title: "Моніторинг · запчастини для оборони",
    targetLabel: "Потрібний NSN",
    foundLabel: "NSN із джерела",
    same: "Номери збігаються. Перевірте джерело перед підтвердженням.",
    different: "Номери різні. Перевірте цифри або відкладіть рішення.",
    instructions: "Введіть потрібний NSN і номер із джерела.",
    preview: "Огляд джерела",
    choose: "Вибрати джерело",
    intro: "Перегляньте джерело, порівняйте два NSN, ухваліть рішення локально. Кандидати тут не створюються.",
    local: "Відстежуються джерела, а не їхні учасники. Дані залишаються в цьому браузері для цього облікового запису. Контакти не імпортуються, повідомлення не надсилаються.",
    officialDatabase: "Офіційна база даних", officialAgency: "Офіційна агенція",
    open: "Відкрити джерело", filter: "Стан перевірки", all: "Усі джерела", status: "Відстеження",
    empty: "Немає джерел із таким станом.", storageError: "Локальне відстеження недоступне. Зміну не збережено.",
    nsnTitle: "Перевірка NSN",
    nsnLabel: "Складський номер (NSN)", nsnCheck: "Перевірити", nsnValid: "Формат NSN правильний", nsnInvalid: "Неправильний формат NSN (очікується NNNN-NN-NNN-NNNN).",
    hints: "Підказки для пошуку",
    dashboard: "Панель",
    dashSources: "відстежуваних джерел", dashReviewed: "перевірених джерел", dashPending: "до перевірки", dashDecisions: "рішень людини",
    decisionTitle: "Рішення людини щодо позиції",
    decisionHelp: "Перевірте номер перед рішенням. Каталог не змінюється.",
    decisionSource: "Джерело", decisionValidate: "Затвердити", decisionReject: "Відхилити", decisionHold: "Відкласти",
    decisionSaved: "Рішення збережено.", decisionInvalid: "Введіть коректний NSN перед рішенням.",
    decisionHistory: "Історія рішень", decisionEmpty: "Рішень ще немає.",
    decisionNote: "Рішення людини нічого не публікує автоматично: будь-яка публікація товару підтверджується людиною.",
    guideShow: "Показати довідник", guideHide: "Сховати довідник",
    guideTitle: "Довідник щодо вибору джерела",
    guideIntro: "Три кроки, без надсилання: вибрати джерело, порівняти два NSN, ухвалити локальне рішення.",
    step1Title: "1. Вибрати джерело", step1Body: "Виберіть затверджене офіційне джерело. Огляд показує його домен до перегляду; жоден список не імпортується.",
    step2Title: "2. Порівняти два NSN", step2Body: "Введіть потрібний NSN, потім знайдений у джерелі. Очікуваний формат: NNNN-NN-NNN-NNNN. Порівнюються лише номери, не сумісність і не наявність.",
    step3Title: "3. Вирішити локально", step3Body: "Затвердити можна лише за збігу номерів. Рішення залишається в цьому браузері; воно не публікує картку й не додає клієнта.",
    demoStart: "Спробувати на вигаданому прикладі",
    demoNote: "Локальний приклад: два вигадані однакові номери. Рішення не зберігається, нічого не надсилається.",
    demoApplied: "Приклад завантажено: обидва номери збігаються. Рішення не збережено.",
  },
} satisfies Record<Locale, Record<string, string>>;

export function DefensePartsSourceBoard({ accountId }: { accountId: string | null }) {
  const { locale } = useI18n();
  const copy = COPY[locale];
  const [progress, setProgress] = useState<DefensePartsProgress>({});
  const [filter, setFilter] = useState<DefensePartsReviewState | "all">("all");
  const [failed, setFailed] = useState(false);
  const [nsn, setNsn] = useState("");
  const [checked, setChecked] = useState<"valid" | "invalid" | null>(null);
  const [decisions, setDecisions] = useState<DefenseDecisionEntry[]>([]);
  const [decisionSource, setDecisionSource] = useState<string>(DEFENSE_PARTS_SOURCES[0].id);
  const [decisionNsn, setDecisionNsn] = useState("");
  const [decisionMessage, setDecisionMessage] = useState<"saved" | "invalid" | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [demoApplied, setDemoApplied] = useState(false);
  const accountKey = defensePartsAccountKey(accountId);

  const comparison = compareDefenseReferences(nsn, decisionNsn);
  const sourcePreview = DEFENSE_PARTS_SOURCES.find(source => source.id === decisionSource);
  function chooseSource(id: string) {
    if (id !== decisionSource) setDecisionNsn("");
    setDecisionSource(id);
    setDecisionMessage(null);
  }

  /** Démonstration locale : remplit deux NSN fictifs, sans décision ni écriture. */
  function applyDemo() {
    setNsn(DEFENSE_PARTS_DEMO.requested);
    setDecisionNsn(DEFENSE_PARTS_DEMO.found);
    setChecked(null);
    setDecisionMessage(null);
    setDemoApplied(true);
  }

  useEffect(() => {
    // Tout est relu pour le compte courant : aucune valeur du compte
    // précédent ne reste à l’écran après une déconnexion ou un changement.
    setFailed(false);
    setFilter("all");
    setNsn("");
    setChecked(null);
    setDecisionNsn("");
    setDecisionMessage(null);
    setDemoApplied(false);
    setDecisionSource(DEFENSE_PARTS_SOURCES[0].id);
    try {
      setProgress(readDefensePartsProgress(window.localStorage, accountKey));
      setDecisions(readDefenseDecisions(window.localStorage, accountKey));
    }
    catch {
      setProgress({});
      setDecisions([]);
      setFailed(true);
    }
  }, [accountId]);

  function decide(decision: string) {
    if (!comparison || !accountKey || (decision === "validated" && !comparison.match)) return;
    try {
      const next = appendDefenseDecision(window.localStorage, accountKey, {
        nsn: comparison.found, requestedNsn: comparison.target, sourceId: decisionSource, decision,
      });
      if (!next) { setDecisionMessage("invalid"); return; }
      setDecisions(next);
      setDecisionNsn("");
      setDecisionMessage("saved");
      setFailed(false);
    } catch { setDecisionMessage(null); setFailed(true); }
  }

  function update(source: string, state: string) {
    try {
      const next = setDefensePartsProgress(window.localStorage, accountKey, source, state);
      if (next) { setProgress(next); setFailed(false); }
    } catch { setFailed(true); }
  }

  // « Toutes » montre toujours les sources ; un état vide ne peut venir que
  // d’un filtre précis (ou d’une liste vide).
  const shown = DEFENSE_PARTS_SOURCES.filter(({ id }) => filter === "all" || filter === (progress[id] ?? "pending"));
  const reviewedCount = DEFENSE_PARTS_SOURCES.filter(({ id }) => Boolean(progress[id])).length;
  const pendingCount = DEFENSE_PARTS_SOURCES.length - reviewedCount;
  const control = "min-h-10 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

  return (
    <section aria-labelledby="defense-parts-research-title" className="mx-auto max-w-6xl space-y-4 text-slate-900">
      <div className="flex items-start gap-3">
        <FileSearch aria-hidden className="mt-1 size-7 shrink-0 text-brand"/>
        <div className="min-w-0 space-y-1">
      <h2 id="defense-parts-research-title" className="min-w-0 break-words text-2xl font-semibold text-slate-900">{copy.title}</h2>
      <p className="max-w-3xl text-sm leading-relaxed text-slate-600">{copy.intro}</p>
        </div>
      </div>
      <section aria-labelledby="defense-parts-guide-title" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 id="defense-parts-guide-title" className="min-w-0 break-words text-lg font-semibold text-brand-navy">{guideOpen ? copy.guideTitle : copy.guideShow}</h3>
          <button type="button" aria-expanded={guideOpen} aria-controls="defense-parts-guide-body" onClick={() => setGuideOpen((value) => !value)}
            className="min-h-10 rounded-lg bg-blue-50 px-4 text-sm font-semibold text-brand hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
            {guideOpen ? copy.guideHide : copy.guideShow}
          </button>
        </div>
        {guideOpen && (
          <div id="defense-parts-guide-body" className="mt-3 space-y-2 text-sm text-slate-700">
            <p className="leading-relaxed">{copy.guideIntro}</p>
            <ol className="grid gap-2 sm:grid-cols-3">
              {([[copy.step1Title, copy.step1Body], [copy.step2Title, copy.step2Body], [copy.step3Title, copy.step3Body]] as const).map(([title, body]) => (
                <li key={title} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="font-semibold text-brand-navy">{title}</p>
                  <p className="mt-1 break-words text-xs leading-relaxed text-slate-600">{body}</p>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
              <button type="button" onClick={applyDemo}
                className="min-h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
                {copy.demoStart}
              </button>
              <p className="min-w-0 flex-1 basis-60 break-words text-xs leading-relaxed text-slate-700">{copy.demoNote}</p>
            </div>
            {demoApplied && <p role="status" className="text-sm font-semibold text-emerald-800">{copy.demoApplied}</p>}
          </div>
        )}
      </section>
      <section aria-labelledby="defense-parts-dashboard-title" className="rounded-2xl bg-brand-navy px-5 py-4 text-white shadow-sm">
        <h3 id="defense-parts-dashboard-title" className="sr-only">{copy.dashboard}</h3>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-0.5"><dt className="break-words text-blue-100">{copy.dashSources}</dt><dd className="text-2xl font-semibold tabular-nums">{DEFENSE_PARTS_SOURCES.length}</dd></div>
          <div className="flex min-w-0 flex-col gap-0.5"><dt className="break-words text-blue-100">{copy.dashReviewed}</dt><dd className="text-2xl font-semibold tabular-nums">{reviewedCount}</dd></div>
          <div className="flex min-w-0 flex-col gap-0.5"><dt className="break-words text-blue-100">{copy.dashPending}</dt><dd className="text-2xl font-semibold tabular-nums">{pendingCount}</dd></div>
          <div className="flex min-w-0 flex-col gap-0.5"><dt className="break-words text-blue-100">{copy.dashDecisions}</dt><dd className="text-2xl font-semibold tabular-nums">{decisions.length}</dd></div>
        </dl>
      </section>
      <label className="flex flex-wrap items-center gap-2 text-sm text-slate-900">{copy.filter}
        <select className={control} value={filter} onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "all" || DEFENSE_PARTS_REVIEW_STATES.some((state) => state === value))
            setFilter(value as DefensePartsReviewState | "all");
        }}>
          <option value="all">{copy.all}</option>
          {DEFENSE_PARTS_REVIEW_STATES.map((state) => <option key={state} value={state}>{defensePartsStateLabel(state, locale)}</option>)}
        </select>
      </label>
      {failed && <p role="alert" className="text-sm text-red-800">{copy.storageError}</p>}
      {shown.length ? (
        <ul className="grid gap-3 md:grid-cols-3">
          {shown.map((source) => (
            <li key={source.id} className={"flex min-w-0 flex-col gap-2 rounded-xl border bg-white p-4 shadow-sm " +
              (decisionSource === source.id ? "border-brand ring-1 ring-brand" : "border-slate-200")}>
              <div>
                <h3 className="min-w-0 break-words font-semibold text-brand-navy">{defensePartsSourceLabel(source.id, locale)}</h3>
                <p className="text-sm text-slate-600">{copy[source.kind]}</p>
              </div>
              <a href={source.href} target="_blank" rel="noopener noreferrer" aria-label={copy.open + " : " + defensePartsSourceLabel(source.id, locale)}
                className="mt-auto inline-flex min-h-9 max-w-full items-center gap-2 break-words text-sm text-brand underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
                {copy.open}<ExternalLink aria-hidden="true" className="size-4" />
              </a>
              <label className="flex flex-wrap items-center gap-2 text-sm text-slate-900">
                {copy.status}<select className={control} aria-label={copy.status + " : " + defensePartsSourceLabel(source.id, locale)}
                  value={progress[source.id] ?? "pending"} onChange={(event) => update(source.id, event.currentTarget.value)}>
                  {DEFENSE_PARTS_REVIEW_STATES.map((state) => <option key={state} value={state}>{defensePartsStateLabel(state, locale)}</option>)}
                </select>
              </label>
              <a href="#defense-parts-nsn-title" aria-current={decisionSource === source.id ? "true" : undefined}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-blue-50 px-3 text-sm font-medium text-brand hover:bg-blue-100 aria-current:bg-brand aria-current:text-white"
                onClick={() => chooseSource(source.id)}>{copy.choose}</a>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="text-sm text-slate-900">{copy.empty}</p>
      )}
      <section aria-labelledby="defense-parts-nsn-title" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 id="defense-parts-nsn-title" className="scroll-mt-24 text-lg font-semibold text-brand-navy">{copy.nsnTitle}</h3>
        <p className="text-sm leading-relaxed text-slate-600">{copy.instructions}</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 text-sm text-slate-900"><span className="sr-only">{copy.nsnLabel} </span>{copy.targetLabel}
            <input type="text" inputMode="numeric" dir="ltr" value={nsn}
              aria-invalid={checked === "invalid" || undefined}
              aria-describedby={checked ? "defense-parts-nsn-feedback" : undefined}
              onChange={(event) => { setNsn(event.currentTarget.value); setChecked(null); setDecisionMessage(null); }}
              className="mt-1 block min-h-10 w-64 max-w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus-visible:outline-brand" />
          </label>
          <button type="button" className="min-h-10 rounded-lg bg-blue-50 px-5 text-sm font-semibold text-brand hover:bg-blue-100" onClick={() => setChecked(checkDefenseNsn(nsn).state)}>{copy.nsnCheck}</button>
        </div>
        {checked && (
          <p id="defense-parts-nsn-feedback" role="status" className="text-sm font-semibold text-slate-900">
            {checked === "valid" ? copy.nsnValid : copy.nsnInvalid}
          </p>
        )}
        <p className="break-words text-sm text-slate-600" dir="auto">{copy.hints} : <bdi dir="ltr">{DEFENSE_PARTS_HINTS}</bdi></p>
      </section>
      <section aria-labelledby="defense-parts-decision-title" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 id="defense-parts-decision-title" className="flex items-center gap-2 text-lg font-semibold text-brand-navy"><Scale aria-hidden className="size-5 text-brand"/>{copy.decisionTitle}</h3>
        <p className="text-sm leading-relaxed text-slate-600">{copy.decisionHelp}</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-col gap-1 text-sm text-slate-900">{copy.decisionSource}
            <select className={control} value={decisionSource} onChange={(event) => chooseSource(event.currentTarget.value)}>
              {DEFENSE_PARTS_SOURCES.map((source) => <option key={source.id} value={source.id}>{defensePartsSourceLabel(source.id, locale)}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm text-slate-900">{copy.foundLabel}
            <input type="text" inputMode="numeric" dir="ltr" value={decisionNsn}
              aria-invalid={decisionMessage === "invalid" || undefined}
              aria-describedby={decisionMessage === "invalid" ? "defense-parts-decision-feedback" : undefined}
              onChange={(event) => { setDecisionNsn(event.currentTarget.value); setDecisionMessage(null); }}
              className="mt-1 block min-h-10 w-64 max-w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus-visible:outline-brand" />
          </label>
        </div>
        {sourcePreview && <aside aria-label={copy.preview} className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-brand-navy">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{copy.preview} · {defensePartsSourceLabel(sourcePreview.id, locale)}</span>
            <a target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand underline" href={sourcePreview.href}>
              <bdi dir="ltr">{new URL(sourcePreview.href).hostname}</bdi><ExternalLink aria-hidden size={14}/>
            </a>
          </div>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="space-y-1"><dt className="text-slate-700">{copy.targetLabel}</dt><dd><bdi dir="ltr" className="font-mono">{normalizeDefenseNsn(nsn) ?? "—"}</bdi></dd></div>
            <div className="space-y-1"><dt className="text-slate-700">{copy.foundLabel}</dt><dd><bdi dir="ltr" className="font-mono">{normalizeDefenseNsn(decisionNsn) ?? "—"}</bdi></dd></div>
          </dl>
          <p className={"mt-2 font-semibold " + (!comparison ? "text-slate-700" : comparison.match ? "text-emerald-800" : "text-amber-900")} role="status">{comparison ? (comparison.match ? copy.same : copy.different)
            : nsn && decisionNsn ? copy.nsnInvalid : copy.instructions}</p>
        </aside>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!accountKey || !comparison?.match} className="min-h-10 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-navy disabled:opacity-50" onClick={() => decide("validated")}>{copy.decisionValidate}</button>
          <button type="button" className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50" disabled={!accountKey || !comparison} onClick={() => decide("rejected")}>{copy.decisionReject}</button>
          <button type="button" className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50" disabled={!accountKey || !comparison} onClick={() => decide("on_hold")}>{copy.decisionHold}</button>
        </div>
        {decisionMessage === "saved" && <p role="status" className="text-sm font-semibold text-emerald-800">{copy.decisionSaved} <bdi dir="ltr">{decisions[0]?.nsn}</bdi></p>}
        {decisionMessage === "invalid" && (
          <p id="defense-parts-decision-feedback" role="alert" className="text-sm font-semibold text-slate-900">{copy.decisionInvalid}</p>
        )}
        <p className="text-xs text-slate-600">{copy.decisionNote}</p>
        <h4 className="flex items-center gap-2 border-t border-slate-200 pt-4 text-sm font-semibold text-brand-navy"><History aria-hidden className="size-4"/>{copy.decisionHistory}</h4>
        <p className="text-xs text-slate-600">{copy.local}</p>
        {!decisions.length ? <p role="status" className="text-sm text-slate-600">{copy.decisionEmpty}</p> : (
          <ul className="space-y-1 text-sm text-slate-600">
            {decisions.slice(0, 20).map((entry, index) => (
              <li key={entry.at + "-" + index} className="flex flex-wrap items-center gap-3 border-t border-slate-200 py-2">
                {entry.requestedNsn && <span className="text-slate-600">{copy.targetLabel} <bdi dir="ltr">{entry.requestedNsn}</bdi></span>}
                <span className="font-medium">{copy.foundLabel} <bdi dir="ltr">{entry.nsn}</bdi></span>
                <span className="text-slate-600">{defensePartsSourceLabel(entry.sourceId, locale)}</span>
                <span className="rounded-full bg-blue-50 px-2 py-1 text-xs text-brand">{defensePartsDecisionLabel(entry.decision, locale)}</span>
                <time className="text-xs text-slate-600" dateTime={entry.at}>{defensePartsDateLabel(entry.at, locale)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export default function AdminDefensePartsProspecting() {
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  return <AdminShell lightWorkspace><DefensePartsSourceBoard key={accountId ?? "signed-out"} accountId={accountId} /></AdminShell>;
}
