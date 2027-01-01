import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import {
  HERO_TILES,
  HERO_SLOTS_KEY,
  VEHICLES,
  defaultDisplay,
  heroLayout,
  heroMediaAddress,
  heroTiles,
  parseDisplay,
  parseSlots,
  serializeSlots,
  slotIsSet,
  type Display,
  type HeroMedia,
  type HeroSlot,
  type HeroSlots,
  type HeroTile,
  type Vehicle,
} from "@shared/vehicle-display";
import { Assembly } from "@/components/VehicleExplorer";
import { useI18n } from "@/i18n/I18nProvider";
import { Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

/**
 * Contenu du site · onglet « Hero ».
 *
 * Le véhicule interactif et les tuiles de plateforme se règlent ici, plus dans
 * « Réglages ». Chaque emplacement (bloc production, chacune des six tuiles)
 * porte ses propres choix : afficher le véhicule interactif, ou lui donner son
 * propre média. Ce qui n'est pas choisi suit la présentation générale
 * (`showcase.vehicles`), donc une configuration existante garde son rendu.
 */

const copy = {
  fr: {
    title: "Hero de l’accueil",
    hint: "Choisissez ce que montre le premier écran, puis chaque tuile de plateforme. Rien n’est publié avant « Enregistrer ».",
    classic: "Classique",
    interactive: "3D seule",
    both: "Bascule",
    stacked: "Deux sections",
    renderer: "Rendu du véhicule",
    featured: "Véhicule à la une",
    modeHint: "Classique : la bannière d’origine. 3D seule : le véhicule remplace la bannière. Bascule : la bannière reste, un bouton ouvre le véhicule. Deux sections : la bannière puis le véhicule plus bas.",
    preview: "Aperçu",
    previewHint: "Aperçu avant enregistrement : rien n’est publié tant que vous n’avez pas enregistré.",
    production: "Bloc production (premier Hero)",
    tiles: "Tuiles de plateforme",
    slotShowcase: "Véhicule interactif",
    slotMedia: "Média de l’emplacement",
    slotInherited: "Suit la présentation générale",
    slotOverride: "Réglé pour cet emplacement",
    mediaNone: "Aucun média",
    mediaImage: "Image",
    mediaVideo: "Vidéo",
    mediaUrl: "Adresse du média",
    mediaAlt: "Texte alternatif",
    mediaPoster: "Image d’attente (vidéo)",
    mediaClear: "Retirer le média",
    mediaInvalid: "Adresse invalide : utilisez https:// ou un chemin du site (/images/…).",
    save: "Enregistrer la présentation",
    saved: "Présentation enregistrée",
    saveError: "Enregistrement impossible. Réessayez.",
    saveRefused: "Modification réservée au super administrateur.",
    reset: "Revenir à la présentation enregistrée",
    dirty: "Modifications non enregistrées",
    previewClassic: "Bannière classique",
    previewExplorer: "Véhicule interactif",
    previewReplaces: "Le véhicule remplace le premier Hero",
    previewSwitch: "Bouton « Explorer les pièces » sur la bannière",
    previewStacked: "Bloc véhicule repris plus bas",
    previewTile: "Tuile",
    previewMedia: "Média de l’emplacement",
    superAdminOnly: "Seul le super administrateur peut modifier la présentation du Hero.",
    loading: "Chargement…",
    error: "Impossible de charger la présentation.",
    retry: "Réessayer",
    lang: "fr",
    dir: "ltr",
  },
  en: {
    title: "Home hero",
    hint: "Choose what the first screen shows, then each platform tile. Nothing is published until you press Save.",
    classic: "Classic",
    interactive: "3D only",
    both: "Switch",
    stacked: "Two sections",
    renderer: "Vehicle rendering",
    featured: "Featured vehicle",
    modeHint: "Classic: the original banner. 3D only: the vehicle replaces the banner. Switch: the banner stays and a button opens the vehicle. Two sections: the banner, then the vehicle further down.",
    preview: "Preview",
    previewHint: "Preview before saving: nothing is published until you save.",
    production: "Production block (first hero)",
    tiles: "Platform tiles",
    slotShowcase: "Interactive vehicle",
    slotMedia: "Slot media",
    slotInherited: "Follows the general presentation",
    slotOverride: "Set for this slot",
    mediaNone: "No media",
    mediaImage: "Image",
    mediaVideo: "Video",
    mediaUrl: "Media address",
    mediaAlt: "Alternative text",
    mediaPoster: "Poster image (video)",
    mediaClear: "Remove media",
    mediaInvalid: "Invalid address: use https:// or a site path (/images/…).",
    save: "Save presentation",
    saved: "Presentation saved",
    saveError: "Could not save. Try again.",
    saveRefused: "Changes are restricted to the super administrator.",
    reset: "Back to the saved presentation",
    dirty: "Unsaved changes",
    previewClassic: "Classic banner",
    previewExplorer: "Interactive vehicle",
    previewReplaces: "The vehicle replaces the first hero",
    previewSwitch: "“Explore parts” button on the banner",
    previewStacked: "Vehicle block repeated further down",
    previewTile: "Tile",
    previewMedia: "Slot media",
    superAdminOnly: "Only the super administrator can change the hero presentation.",
    loading: "Loading…",
    error: "Could not load the presentation.",
    retry: "Retry",
    lang: "en",
    dir: "ltr",
  },
  tr: {
    title: "Ana sayfa hero",
    hint: "İlk ekranın ne göstereceğini, ardından her platform kartını seçin. Kaydetmeden hiçbir şey yayınlanmaz.",
    classic: "Klasik",
    interactive: "Yalnızca 3D",
    both: "Geçiş",
    stacked: "İki bölüm",
    renderer: "Araç görünümü",
    featured: "Öne çıkan araç",
    modeHint: "Klasik: özgün afiş. Yalnızca 3D: araç afişin yerini alır. Geçiş: afiş kalır, bir düğme aracı açar. İki bölüm: afiş, ardından aşağıda araç.",
    preview: "Önizleme",
    previewHint: "Kaydetmeden önce önizleme: kaydedene kadar hiçbir şey yayınlanmaz.",
    production: "Üretim bloğu (ilk hero)",
    tiles: "Platform kartları",
    slotShowcase: "Etkileşimli araç",
    slotMedia: "Kart medyası",
    slotInherited: "Genel görünümü izler",
    slotOverride: "Bu kart için ayarlandı",
    mediaNone: "Medya yok",
    mediaImage: "Görsel",
    mediaVideo: "Video",
    mediaUrl: "Medya adresi",
    mediaAlt: "Alternatif metin",
    mediaPoster: "Bekleme görseli (video)",
    mediaClear: "Medyayı kaldır",
    mediaInvalid: "Geçersiz adres: https:// veya site yolu (/images/…) kullanın.",
    save: "Görünümü kaydet",
    saved: "Görünüm kaydedildi",
    saveError: "Kaydedilemedi. Tekrar deneyin.",
    saveRefused: "Değişiklikler süper yöneticiye ayrılmıştır.",
    reset: "Kayıtlı görünüme dön",
    dirty: "Kaydedilmemiş değişiklikler",
    previewClassic: "Klasik afiş",
    previewExplorer: "Etkileşimli araç",
    previewReplaces: "Araç ilk hero’nun yerini alır",
    previewSwitch: "Afişte « Parçaları keşfedin » düğmesi",
    previewStacked: "Araç bloğu aşağıda tekrar edilir",
    previewTile: "Kart",
    previewMedia: "Kart medyası",
    superAdminOnly: "Hero görünümünü yalnızca süper yönetici değiştirebilir.",
    loading: "Yükleniyor…",
    error: "Görünüm yüklenemedi.",
    retry: "Tekrar dene",
    lang: "tr",
    dir: "ltr",
  },
  ru: {
    title: "Hero главной страницы",
    hint: "Выберите, что показывает первый экран, затем каждую плитку платформы. Ничего не публикуется до нажатия «Сохранить».",
    classic: "Классика",
    interactive: "Только 3D",
    both: "Переключатель",
    stacked: "Два раздела",
    renderer: "Вид техники",
    featured: "Главная модель",
    modeHint: "Классика: исходный баннер. Только 3D: техника заменяет баннер. Переключатель: баннер остаётся, кнопка открывает технику. Два раздела: баннер, затем техника ниже.",
    preview: "Предпросмотр",
    previewHint: "Предпросмотр до сохранения: ничего не публикуется, пока вы не сохраните.",
    production: "Производственный блок (первый hero)",
    tiles: "Плитки платформ",
    slotShowcase: "Интерактивная техника",
    slotMedia: "Медиа плитки",
    slotInherited: "Следует общему виду",
    slotOverride: "Настроено для этой плитки",
    mediaNone: "Без медиа",
    mediaImage: "Изображение",
    mediaVideo: "Видео",
    mediaUrl: "Адрес медиа",
    mediaAlt: "Альтернативный текст",
    mediaPoster: "Постер (видео)",
    mediaClear: "Убрать медиа",
    mediaInvalid: "Неверный адрес: используйте https:// или путь сайта (/images/…).",
    save: "Сохранить вид",
    saved: "Вид сохранён",
    saveError: "Ошибка. Повторите попытку.",
    saveRefused: "Изменения доступны только супер-администратору.",
    reset: "Вернуться к сохранённому виду",
    dirty: "Несохранённые изменения",
    previewClassic: "Классический баннер",
    previewExplorer: "Интерактивная техника",
    previewReplaces: "Техника заменяет первый hero",
    previewSwitch: "Кнопка «Изучить детали» на баннере",
    previewStacked: "Блок техники повторяется ниже",
    previewTile: "Плитка",
    previewMedia: "Медиа плитки",
    superAdminOnly: "Менять вид hero может только супер-администратор.",
    loading: "Загрузка…",
    error: "Не удалось загрузить вид.",
    retry: "Повторить",
    lang: "ru",
    dir: "ltr",
  },
  uk: {
    title: "Hero головної сторінки",
    hint: "Виберіть, що показує перший екран, потім кожну плитку платформи. Нічого не публікується до натискання «Зберегти».",
    classic: "Класика",
    interactive: "Лише 3D",
    both: "Перемикач",
    stacked: "Два розділи",
    renderer: "Вигляд техніки",
    featured: "Головна модель",
    modeHint: "Класика: початковий банер. Лише 3D: техніка замінює банер. Перемикач: банер лишається, кнопка відкриває техніку. Два розділи: банер, потім техніка нижче.",
    preview: "Попередній перегляд",
    previewHint: "Перегляд до збереження: нічого не публікується, доки ви не збережете.",
    production: "Виробничий блок (перший hero)",
    tiles: "Плитки платформ",
    slotShowcase: "Інтерактивна техніка",
    slotMedia: "Медіа плитки",
    slotInherited: "Слідує загальному вигляду",
    slotOverride: "Налаштовано для цієї плитки",
    mediaNone: "Без медіа",
    mediaImage: "Зображення",
    mediaVideo: "Відео",
    mediaUrl: "Адреса медіа",
    mediaAlt: "Альтернативний текст",
    mediaPoster: "Постер (відео)",
    mediaClear: "Прибрати медіа",
    mediaInvalid: "Невірна адреса: використайте https:// або шлях сайту (/images/…).",
    save: "Зберегти вигляд",
    saved: "Вигляд збережено",
    saveError: "Помилка. Спробуйте ще раз.",
    saveRefused: "Зміни доступні лише супер-адміністратору.",
    reset: "Повернутися до збереженого вигляду",
    dirty: "Незбережені зміни",
    previewClassic: "Класичний банер",
    previewExplorer: "Інтерактивна техніка",
    previewReplaces: "Техніка замінює перший hero",
    previewSwitch: "Кнопка «Переглянути деталі» на банері",
    previewStacked: "Блок техніки повторюється нижче",
    previewTile: "Плитка",
    previewMedia: "Медіа плитки",
    superAdminOnly: "Змінювати вигляд hero може лише супер-адміністратор.",
    loading: "Завантаження…",
    error: "Не вдалося завантажити вигляд.",
    retry: "Повторити",
    lang: "uk",
    dir: "ltr",
  },
  ar: {
    title: "بطل الصفحة الرئيسية",
    hint: "اختر ما تعرضه الشاشة الأولى، ثم كل بطاقة منصّة. لا يُنشر شيء قبل الضغط على «حفظ».",
    classic: "تقليدي",
    interactive: "ثلاثي الأبعاد فقط",
    both: "تبديل",
    stacked: "قسمان",
    renderer: "عرض المركبة",
    featured: "المركبة الرئيسية",
    modeHint: "تقليدي: اللافتة الأصلية. ثلاثي الأبعاد فقط: المركبة تحل محل اللافتة. تبديل: تبقى اللافتة وزر يفتح المركبة. قسمان: اللافتة ثم المركبة أسفل.",
    preview: "معاينة",
    previewHint: "معاينة قبل الحفظ: لا يُنشر شيء قبل أن تحفظ.",
    production: "كتلة الإنتاج (البطل الأول)",
    tiles: "بطاقات المنصات",
    slotShowcase: "مركبة تفاعلية",
    slotMedia: "وسائط البطاقة",
    slotInherited: "يتبع العرض العام",
    slotOverride: "مضبوط لهذه البطاقة",
    mediaNone: "بلا وسائط",
    mediaImage: "صورة",
    mediaVideo: "فيديو",
    mediaUrl: "عنوان الوسائط",
    mediaAlt: "نص بديل",
    mediaPoster: "صورة الانتظار (فيديو)",
    mediaClear: "إزالة الوسائط",
    mediaInvalid: "عنوان غير صالح: استخدم https:// أو مسار الموقع (/images/…).",
    save: "حفظ العرض",
    saved: "تم حفظ العرض",
    saveError: "تعذر الحفظ. أعد المحاولة.",
    saveRefused: "التعديل محجوز للمشرف الأعلى.",
    reset: "العودة إلى العرض المحفوظ",
    dirty: "تغييرات غير محفوظة",
    previewClassic: "اللافتة التقليدية",
    previewExplorer: "مركبة تفاعلية",
    previewReplaces: "المركبة تحل محل البطل الأول",
    previewSwitch: "زر «استكشف القطع» على اللافتة",
    previewStacked: "تتكرر كتلة المركبة أسفل",
    previewTile: "بطاقة",
    previewMedia: "وسائط البطاقة",
    superAdminOnly: "تعديل عرض البطل مخصص للمشرف الأعلى.",
    loading: "جارٍ التحميل…",
    error: "تعذر تحميل العرض.",
    retry: "إعادة المحاولة",
    lang: "ar",
    dir: "rtl",
  },
} as const;

type Copy = typeof copy[keyof typeof copy];
type Mode = Display["mode"];
type SlotKey = "production" | HeroTile;

const MODES: readonly Mode[] = ["classic", "interactive", "both", "stacked"];
const MODE_LABEL: Record<Mode, keyof Copy> = {
  classic: "classic",
  interactive: "interactive",
  both: "both",
  stacked: "stacked",
};

/** Un choix d'emplacement nettoyé, ou `null` s'il n'exprime rien. */
function cleanSlot(slot: HeroSlot | undefined): HeroSlot | null {
  if (!slot) return null;
  const clean: HeroSlot = {};
  if (slot.showcase !== undefined) clean.showcase = slot.showcase;
  if (slot.media && heroMediaAddress(slot.media.url)) {
    clean.media = slot.media;
  }
  return clean.showcase === undefined && !clean.media ? null : clean;
}

function mediaIsValid(media: HeroMedia | null | undefined): boolean {
  if (!media) return true;
  if (!heroMediaAddress(media.url)) return false;
  if (media.poster && !heroMediaAddress(media.poster)) return false;
  return true;
}

function mediaLabel(c: Copy, media: HeroMedia | null): string {
  if (!media) return c.mediaNone;
  return media.kind === "video" ? c.mediaVideo : c.mediaImage;
}

export default function AdminHero({ displayRaw, slotsRaw }: { displayRaw?: string; slotsRaw?: string }) {
  const { locale } = useI18n();
  const c: Copy = (copy as Record<string, Copy>)[locale] ?? copy.en;
  const permissions = trpc.admin.privileges.useQuery();
  const utils = trpc.useUtils();
  const [draft, setDraft] = useState<Display | undefined>();
  const [draftSlots, setDraftSlots] = useState<HeroSlots | undefined>();
  const [preview, setPreview] = useState(true);
  const save = trpc.cms.saveVehicleDisplay.useMutation({
    onSuccess: async () => {
      await Promise.all([utils.cms.publicSettings.invalidate(), utils.cms.adminSettings.invalidate()]);
      setDraft(undefined);
      setDraftSlots(undefined);
    },
  });

  const stored = useMemo(() => parseDisplay(displayRaw), [displayRaw]);
  const storedSlots = useMemo(() => parseSlots(slotsRaw), [slotsRaw]);
  const display = draft ?? stored;
  const slots = draftSlots ?? storedSlots;

  // Une nouvelle valeur enregistrée (rechargement, autre onglet) efface le brouillon.
  useEffect(() => {
    setDraft(undefined);
    setDraftSlots(undefined);
  }, [displayRaw, slotsRaw]);

  const superAdmin = permissions.data?.superAdmin === true;

  // Un emplacement sans aucun choix disparaît de la structure : l'enregistrement
  // ne traîne jamais un `{}` ni un média vide laissé par une saisie interrompue.
  const prune = (slots: HeroSlots): HeroSlots => {
    const clean: HeroSlots = {};
    const production = cleanSlot(slots.production);
    if (production) clean.production = production;
    const tiles = Object.fromEntries(
      Object.entries(slots.tiles ?? {}).flatMap(([id, value]) => {
        const cleanTile = cleanSlot(value);
        return cleanTile ? [[id, cleanTile]] : [];
      }),
    ) as NonNullable<HeroSlots["tiles"]>;
    if (Object.keys(tiles).length > 0) clean.tiles = tiles;
    return clean;
  };

  const change = (patch: Partial<Display>) => {
    save.reset();
    setDraft({ ...display, ...patch });
  };

  const changeSlot = (slot: SlotKey, patch: Partial<HeroSlot>) => {
    save.reset();
    const next: HeroSlots = { production: slots.production, tiles: { ...(slots.tiles ?? {}) } };
    const previous: HeroSlot = slot === "production" ? (next.production ?? {}) : (next.tiles?.[slot] ?? {});
    const merged: HeroSlot = { ...previous, ...patch };
    // Un champ remis à « hérité » disparaît : le mode général reprend la main,
    // exactement comme sur une configuration neuve.
    if (merged.showcase === undefined) delete merged.showcase;
    if (merged.media === undefined || merged.media === null) delete merged.media;
    const empty = Object.keys(merged).length === 0;
    if (slot === "production") {
      if (empty) delete next.production;
      else next.production = merged;
    } else {
      const tiles = { ...(next.tiles ?? {}) };
      if (empty) delete tiles[slot];
      else tiles[slot] = merged;
      next.tiles = tiles;
    }
    if (!next.tiles || Object.keys(next.tiles).length === 0) delete next.tiles;
    if (!next.production && !next.tiles) {
      setDraftSlots(undefined);
      setDraft(display);
      return;
    }
    setDraftSlots(next);
    setDraft(display);
  };

  const slotValue = (slot: SlotKey): HeroSlot => {
    const value = slot === "production" ? slots.production : slots.tiles?.[slot];
    return value ?? {};
  };

  const layout = heroLayout(display, slots);
  const tiles = heroTiles(display, slots);
  const vehicle: Vehicle = layout.featured;
  const invalidMedia = !mediaIsValid(slotValue("production").media) ||
    HERO_TILES.some(t => !mediaIsValid(slotValue(t.id).media));
  const dirty = JSON.stringify(display) !== JSON.stringify(stored) ||
    serializeSlots(slots) !== serializeSlots(storedSlots);
  const canSave = superAdmin && dirty && !save.isPending && !invalidMedia;

  function onSave() {
    if (!canSave) return;
    // `showcase.vehicles` garde exactement la forme historique ; les choix par
    // emplacement partent à part, et seulement s'il y en a.
    const payload: Display = {
      mode: display.mode,
      featured: display.featured,
      enabled: display.enabled,
      ...(display.renderer ? { renderer: display.renderer } : {}),
    };
    const cleanSlots = prune(slots);
    save.mutate(Object.keys(cleanSlots).length === 0 ? payload : { ...payload, slots: cleanSlots });
  }

  const modeLabel = (mode: Mode) => c[MODE_LABEL[mode]];

  return (
    <section id="vehicle-options" lang={c.lang} dir={c.dir} aria-labelledby="hero-settings-title" className="mb-5 rounded-lg border border-white/15 bg-white/[0.03] p-4 text-paper">
      <h3 id="hero-settings-title" className="font-display text-lg font-semibold text-paper">{c.title}</h3>
      <p className="mt-1 max-w-3xl text-sm text-paper/60">{c.hint}</p>

      {permissions.isLoading && <div className="py-6"><Spinner label={c.loading} /></div>}

      {permissions.isError && (
        <p role="alert" className="my-4 border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-red-200">
          {c.error}
        </p>
      )}

      {permissions.isSuccess && !superAdmin && (
        <p role="status" data-hero-readonly className="my-4 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
          {c.superAdminOnly}
        </p>
      )}

      {permissions.isSuccess && (
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          {/* ── Réglages ─────────────────────────────────────────────── */}
          <fieldset disabled={!superAdmin || save.isPending} className="min-w-0 space-y-5">
            <legend className="sr-only">{c.title}</legend>

            <div className="flex flex-wrap gap-2" role="group" aria-label={c.title}>
              {MODES.map(mode => (
                <button
                  key={mode}
                  type="button"
                  data-mode={mode}
                  aria-pressed={mode === display.mode}
                  onClick={() => change({ mode })}
                  className="rounded border border-white/20 px-3 py-2 text-sm aria-pressed:border-cyan-200 aria-pressed:bg-cyan-200 aria-pressed:text-slate-950"
                >
                  {modeLabel(mode)}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-paper/50">{c.modeHint}</p>

            <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label={c.renderer}>
              <span className="me-1">{c.renderer}</span>
              {(["diagram", "studio"] as const).map(renderer => (
                <button
                  key={renderer}
                  type="button"
                  data-renderer={renderer}
                  className="rounded border border-white/20 px-4 py-2 aria-pressed:bg-cyan-200 aria-pressed:text-slate-950"
                  aria-pressed={(display.renderer ?? "diagram") === renderer}
                  onClick={() => change({ renderer })}
                >
                  {renderer === "studio" ? "3D" : "2D"}
                </button>
              ))}
            </div>

            <label className="block text-sm">
              {c.featured}
              <select
                value={vehicle.id}
                onChange={e => change({ featured: e.currentTarget.value as Vehicle["id"] })}
                className="mt-1 block w-full rounded border border-white/25 bg-slate-900 px-3 py-2 text-white"
              >
                {VEHICLES.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </label>

            {/* Bloc production : premier Hero */}
            <SlotEditor
              id="production"
              title={c.production}
              copy={c}
              slot={slotValue("production")}
              inherited={display.mode === "interactive"}
              onChange={patch => changeSlot("production", patch)}
            />

            {/* Tuiles de plateforme : six choix indépendants */}
            <fieldset className="border border-white/15 p-3">
              <legend className="px-1 text-sm text-paper/70">{c.tiles}</legend>
              <div className="space-y-3">
                {tiles.map(tile => (
                  <SlotEditor
                    key={tile.id}
                    id={tile.id}
                    title={tile.name}
                    copy={c}
                    slot={slotValue(tile.id)}
                    inherited={display.enabled.includes(tile.id)}
                    onChange={patch => changeSlot(tile.id, patch)}
                  />
                ))}
              </div>
            </fieldset>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-save-vehicles
                disabled={!canSave}
                onClick={onSave}
                className="rounded bg-cyan-200 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
              >
                {c.save}
              </button>
              {dirty && (
                <button
                  type="button"
                  data-reset-hero
                  onClick={() => { save.reset(); setDraft(undefined); setDraftSlots(undefined); }}
                  className="rounded border border-white/20 px-4 py-2 text-sm"
                >
                  {c.reset}
                </button>
              )}
              {dirty && <span className="text-xs text-amber-200/80">{c.dirty}</span>}
            </div>
            <p role="status" className={save.isError ? "text-red-200" : "text-emerald-200"}>
              {save.isError
                ? (save.error?.data?.code === "FORBIDDEN" ? c.saveRefused : c.saveError)
                : save.isSuccess ? c.saved : ""}
            </p>
            {invalidMedia && <p className="text-xs text-amber-200">{c.mediaInvalid}</p>}
          </fieldset>

          {/* ── Aperçu ───────────────────────────────────────────────── */}
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-300">{c.preview} · {vehicle.name}</p>
              <button
                type="button"
                data-toggle-preview
                aria-pressed={preview}
                onClick={() => setPreview(v => !v)}
                className="rounded border border-white/20 px-3 py-1 text-xs"
              >
                {preview ? c.previewHint : c.preview}
              </button>
            </div>
            {preview && (
              <div data-hero-preview className="space-y-4">
                <div className="rounded border border-white/15 bg-ink/60 p-3 text-xs">
                  <ul className="space-y-1 text-paper/80">
                    <li data-preview-flag="classic" data-on={layout.classic ? "true" : "false"}>
                      {layout.classic ? "✓" : "✗"} {c.previewClassic}
                    </li>
                    <li data-preview-flag="replaces" data-on={layout.replacesHero ? "true" : "false"}>
                      {layout.replacesHero ? "✓" : "✗"} {c.previewReplaces}
                    </li>
                    <li data-preview-flag="switch" data-on={layout.switchButton ? "true" : "false"}>
                      {layout.switchButton ? "✓" : "✗"} {c.previewSwitch}
                    </li>
                    <li data-preview-flag="stacked" data-on={layout.stacked ? "true" : "false"}>
                      {layout.stacked ? "✓" : "✗"} {c.previewStacked}
                    </li>
                  </ul>
                </div>
                <div data-preview-tiles className="grid gap-2 sm:grid-cols-2">
                  {tiles.map(tile => (
                    <div
                      key={tile.id}
                      data-preview-tile={tile.id}
                      data-showcase={tile.showcase ? "true" : "false"}
                      className={cn(
                        "rounded border p-2 text-xs",
                        tile.showcase ? "border-cyan-200/60" : "border-white/15",
                      )}
                    >
                      <span className="block font-medium text-paper">{tile.name}</span>
                      <span className="text-paper/60">
                        {c.previewTile} · {tile.showcase ? c.slotShowcase : c.slotInherited}
                      </span>
                      <span className="block text-paper/60">
                        {c.previewMedia} : {mediaLabel(c, tile.media)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="mb-2 text-sm text-slate-300">{c.previewExplorer} · {vehicle.name}</p>
                  <Assembly key={vehicle.id} vehicle={vehicle} renderer={display.renderer ?? "diagram"} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function SlotEditor({
  id, title, copy: c, slot, inherited, onChange,
}: {
  id: SlotKey;
  title: string;
  copy: Copy;
  slot: HeroSlot;
  inherited: boolean;
  onChange: (patch: Partial<HeroSlot>) => void;
}) {
  const media = slot.media ?? null;
  const overridden = slotIsSet(slot);
  const showcase = slot.showcase ?? inherited;
  const kind = media?.kind ?? "image";
  return (
    <fieldset data-slot={id} className="min-w-0 border border-white/12 p-3">
      <legend className="px-1 text-sm text-paper/80">
        {title}
        <span className="ms-2 text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">
          {overridden ? c.slotOverride : c.slotInherited}
        </span>
      </legend>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          data-slot-showcase={id}
          checked={showcase}
          onChange={e => onChange({ showcase: e.target.checked })}
        />
        {c.slotShowcase}
      </label>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <label className="block text-xs text-paper/70">
          {c.slotMedia}
          <select
            data-slot-media-kind={id}
            value={media ? media.kind : ""}
            onChange={e => {
              const value = e.currentTarget.value;
              if (!value) onChange({ media: null });
              else onChange({ media: { kind: value as HeroMedia["kind"], url: media?.url ?? "" } });
            }}
            className="mt-1 block w-full rounded border border-white/25 bg-slate-900 px-2 py-1.5 text-white"
          >
            <option value="">{c.mediaNone}</option>
            <option value="image">{c.mediaImage}</option>
            <option value="video">{c.mediaVideo}</option>
          </select>
        </label>
        <label className="block text-xs text-paper/70">
          {c.mediaUrl}
          <input
            type="url"
            data-slot-media-url={id}
            value={media?.url ?? ""}
            disabled={!media}
            onChange={e => media && onChange({ media: { ...media, url: e.currentTarget.value } })}
            dir="ltr"
            placeholder="/images/…"
            className="mt-1 block w-full rounded border border-white/25 bg-slate-900 px-2 py-1.5 text-white disabled:opacity-40"
          />
        </label>
        {media && (
          <>
            <label className="block text-xs text-paper/70">
              {c.mediaAlt}
              <input
                type="text"
                data-slot-media-alt={id}
                value={media.alt ?? ""}
                onChange={e => onChange({ media: { ...media, alt: e.currentTarget.value } })}
                className="mt-1 block w-full rounded border border-white/25 bg-slate-900 px-2 py-1.5 text-white"
              />
            </label>
            {kind === "video" && (
              <label className="block text-xs text-paper/70">
                {c.mediaPoster}
                <input
                  type="url"
                  data-slot-media-poster={id}
                  value={media.poster ?? ""}
                  onChange={e => onChange({ media: { ...media, poster: e.currentTarget.value } })}
                  dir="ltr"
                  className="mt-1 block w-full rounded border border-white/25 bg-slate-900 px-2 py-1.5 text-white"
                />
              </label>
            )}
            <button
              type="button"
              data-slot-media-clear={id}
              onClick={() => onChange({ media: null })}
              className="justify-self-start rounded border border-white/20 px-3 py-1 text-xs"
            >
              {c.mediaClear}
            </button>
          </>
        )}
      </div>
      {media && !heroMediaAddress(media.url) && <p className="mt-1 text-xs text-amber-200">{c.mediaInvalid}</p>}
    </fieldset>
  );
}

export { defaultDisplay, HERO_SLOTS_KEY };
