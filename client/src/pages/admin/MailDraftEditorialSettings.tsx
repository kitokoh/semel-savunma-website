import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { defaultMailDraftPreferences, hasCloudNoteIdentifier, type MailDraftPreferences } from "@shared/mail-draft-preferences";

const COPY = {
  fr: { tab:"API IA", top:"Gérer les clés des fournisseurs et les consignes de rédaction.", title:"Consignes de rédaction",
    help:"Ces réglages s’appliquent aux brouillons issus de tes notes sur le serveur SEMEL, OpenRouter ou Groq. Ils ne changent pas les règles de confidentialité ou les outils qui lisent un message sur ton appareil.",
    tone:"Ton", professional:"Professionnel", formal:"Soutenu", warm:"Chaleureux", length:"Longueur", short:"Court", standard:"Standard",
    structure:"Présentation", paragraphs:"Paragraphes", bullets:"Liste si utile", language:"Langue du brouillon", current:"Langue de l’interface",
    guideline:"Consigne personnalisée · IA locale serveur uniquement", guidelineHelp:"Optionnel, 280 caractères. Exemple : commencer par remercier et terminer par une prochaine étape. N’ajoute aucun nom, adresse ou contenu confidentiel.", guidelineError:"Retire les coordonnées et les liens de cette consigne.",
    save:"Enregistrer les consignes", saved:"Consignes enregistrées.", restricted:"Seul le super-administrateur peut modifier ces consignes.", error:"Consignes indisponibles ou non enregistrées." },
  en: { tab:"AI API", top:"Manage provider keys and writing preferences.", title:"Writing preferences",
    help:"These settings apply to drafts from your notes on the SEMEL server, OpenRouter, or Groq. They do not change privacy rules or the tools that read a message on your device.",
    tone:"Tone", professional:"Professional", formal:"Formal", warm:"Warm", length:"Length", short:"Short", standard:"Standard",
    structure:"Layout", paragraphs:"Paragraphs", bullets:"List when useful", language:"Draft language", current:"Interface language",
    guideline:"Custom guideline · local server AI only", guidelineHelp:"Optional, up to 280 characters. Example: open with thanks and end with a next step. Do not include names, addresses, or confidential content.", guidelineError:"Remove contact details and links from this guideline.",
    save:"Save preferences", saved:"Preferences saved.", restricted:"Only the super administrator can change these preferences.", error:"Preferences unavailable or not saved." },
  tr: { tab:"Yapay zekâ API", top:"Sağlayıcı anahtarlarını ve yazım tercihlerini yönetin.", title:"Yazım tercihleri",
    help:"Bu tercihler SEMEL sunucusu, OpenRouter veya Groq üzerinde notlardan oluşturulan taslaklara uygulanır. Gizlilik kurallarını veya cihazınızda ileti okuyan araçları değiştirmez.",
    tone:"Üslup", professional:"Profesyonel", formal:"Resmî", warm:"Samimi", length:"Uzunluk", short:"Kısa", standard:"Standart",
    structure:"Biçim", paragraphs:"Paragraflar", bullets:"Gerekirse liste", language:"Taslak dili", current:"Arayüz dili",
    guideline:"Özel yazım kuralı · yalnızca yerel sunucu", guidelineHelp:"İsteğe bağlı, en çok 280 karakter. Örnek: teşekkürle başlayın ve sonraki adımla bitirin. İsim, adres veya gizli içerik eklemeyin.", guidelineError:"Bu kuraldan iletişim bilgilerini ve bağlantıları kaldırın.",
    save:"Tercihleri kaydet", saved:"Tercihler kaydedildi.", restricted:"Bu tercihleri yalnızca üst düzey yönetici değiştirebilir.", error:"Tercihlere ulaşılamıyor veya kaydedilemedi." },
  ar: { tab:"واجهة الذكاء الاصطناعي", top:"إدارة مفاتيح المزوّدين وتفضيلات الكتابة.", title:"تفضيلات الكتابة",
    help:"تُطبّق هذه التفضيلات على المسودات من ملاحظاتك على خادم SEMEL أو OpenRouter أو Groq. لا تغيّر قواعد الخصوصية أو أدوات قراءة الرسائل على جهازك.",
    tone:"النبرة", professional:"مهنية", formal:"رسمية", warm:"ودية", length:"الطول", short:"قصير", standard:"عادي",
    structure:"التنسيق", paragraphs:"فقرات", bullets:"قائمة عند الحاجة", language:"لغة المسودة", current:"لغة الواجهة",
    guideline:"توجيه مخصص · لخادم الذكاء الاصطناعي المحلي فقط", guidelineHelp:"اختياري، حتى 280 حرفًا. مثال: ابدأ بالشكر واختتم بخطوة تالية. لا تُدرج أسماء أو عناوين أو معلومات سرية.", guidelineError:"احذف بيانات الاتصال والروابط من التوجيه.",
    save:"حفظ التفضيلات", saved:"حُفظت التفضيلات.", restricted:"يمكن للمسؤول الأعلى فقط تغيير هذه التفضيلات.", error:"التفضيلات غير متاحة أو لم تُحفظ." },
  ru: { tab:"API ИИ", top:"Управление ключами поставщиков и параметрами писем.", title:"Параметры письма",
    help:"Настройки действуют для черновиков из заметок на сервере SEMEL, в OpenRouter и Groq. Они не меняют правила конфиденциальности и инструменты чтения писем на вашем устройстве.",
    tone:"Тон", professional:"Деловой", formal:"Формальный", warm:"Дружелюбный", length:"Длина", short:"Короткий", standard:"Стандартный",
    structure:"Оформление", paragraphs:"Абзацы", bullets:"Список при необходимости", language:"Язык черновика", current:"Язык интерфейса",
    guideline:"Особое указание · только локальный сервер ИИ", guidelineHelp:"Необязательно, до 280 символов. Например: начните с благодарности и закончите следующим шагом. Не добавляйте имена, адреса и конфиденциальные данные.", guidelineError:"Удалите контакты и ссылки из указания.",
    save:"Сохранить параметры", saved:"Параметры сохранены.", restricted:"Изменять параметры может только суперадминистратор.", error:"Параметры недоступны или не сохранены." },
  uk: { tab:"API ШІ", top:"Керування ключами постачальників і параметрами листів.", title:"Параметри листа",
    help:"Налаштування діють для чернеток із нотаток на сервері SEMEL, в OpenRouter і Groq. Вони не змінюють правила конфіденційності та інструменти читання листів на вашому пристрої.",
    tone:"Тон", professional:"Професійний", formal:"Офіційний", warm:"Дружній", length:"Довжина", short:"Короткий", standard:"Стандартний",
    structure:"Оформлення", paragraphs:"Абзаци", bullets:"Список за потреби", language:"Мова чернетки", current:"Мова інтерфейсу",
    guideline:"Особлива вказівка · лише локальний сервер ШІ", guidelineHelp:"Необов’язково, до 280 символів. Наприклад: почніть із подяки та завершіть наступним кроком. Не додавайте імен, адрес чи конфіденційних відомостей.", guidelineError:"Видаліть контакти та посилання з вказівки.",
    save:"Зберегти параметри", saved:"Параметри збережено.", restricted:"Змінювати параметри може лише суперадміністратор.", error:"Параметри недоступні або не збережені." },
} as const;

export function mailDraftTabCopy(locale: keyof typeof COPY) { return COPY[locale]; }
export { LANGS as draftLanguages };

const LANGS = { fr:"Français", en:"English", tr:"Türkçe", ar:"العربية", ru:"Русский", uk:"Українська" } as const;
const field = "input mt-1 w-full border-paper/20 bg-ink text-paper";

export default function MailDraftEditorialSettings() {
  const { locale, t } = useI18n();
  const copy = COPY[locale];
  const settings = trpc.integrations.mailDraftPreferences.useQuery(undefined, { retry:false });
  const utils = trpc.useUtils();
  const [changes, setChanges] = useState<Partial<MailDraftPreferences>>({});
  const draft = { ...(settings.data?.preferences ?? defaultMailDraftPreferences), ...changes };
  const invalidGuideline = hasCloudNoteIdentifier(draft.localGuideline);
  const save = trpc.integrations.saveMailDraftPreferences.useMutation({
    retry:false, onSuccess: async preferences => {
      utils.integrations.mailDraftPreferences.setData(undefined, previous => previous ? { ...previous, preferences } : previous);
      setChanges({});
      await utils.integrations.mailDraftPreferences.invalidate();
    },
  });

  function update<T extends keyof MailDraftPreferences>(key: T, value: MailDraftPreferences[T]) {
    save.reset();
    setChanges(current => ({ ...current, [key]:value }));
  }

  return <section className="mt-5 border border-paper/15 bg-steel p-5">
    <h3 className="font-display text-xl text-paper">{copy.title}</h3>
    <p className="mt-2 max-w-3xl text-sm text-paper/65">{copy.help}</p>
    {settings.isPending && <p role="status">{t("adm.loading")}</p>}
    {settings.isError && <p role="alert" className="text-amber-200">{copy.error}</p>}
    {settings.data && <form className="mt-3" onSubmit={e=>{
      e.preventDefault();
      if (settings.data?.canManage && !save.isPending && !invalidGuideline) save.mutate(draft);
    }}>
      <fieldset disabled={!settings.data.canManage || save.isPending} className="grid gap-3 sm:grid-cols-2">
        <label>{copy.tone}
          <select className={field} value={draft.tone} onChange={e=>update("tone",e.currentTarget.value as MailDraftPreferences["tone"])}>
            {(["professional","formal","warm"] as const).map(value=><option key={value} value={value}>{copy[value]}</option>)}
          </select>
        </label>
        <label>{copy.length}
          <select className={field} value={draft.length} onChange={e=>update("length",e.currentTarget.value as MailDraftPreferences["length"])}>
            {(["short","standard"] as const).map(value=><option key={value} value={value}>{copy[value]}</option>)}
          </select>
        </label>
        <label>{copy.structure}
          <select className={field} value={draft.structure} onChange={e=>update("structure",e.currentTarget.value as MailDraftPreferences["structure"])}>
            {(["paragraphs","bullets"] as const).map(value=><option key={value} value={value}>{copy[value]}</option>)}
          </select>
        </label>
        <label>{copy.language}
          <select className={field} value={draft.language} onChange={e=>update("language",e.currentTarget.value as MailDraftPreferences["language"])}>
            <option value="current">{copy.current}</option>
            {Object.entries(LANGS).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="sm:col-span-2">{copy.guideline}
          <textarea className={field} rows={2} maxLength={280} value={draft.localGuideline} dir="auto"
            aria-describedby="mail-guideline-help" aria-invalid={invalidGuideline} autoComplete="off"
            onChange={e=>update("localGuideline", e.currentTarget.value)} />
          <span id="mail-guideline-help" className="mt-1 block text-xs text-paper/65">{copy.guidelineHelp}</span>
          {invalidGuideline && <span role="alert" className="block text-sm text-amber-200">{copy.guidelineError}</span>}
        </label>
      </fieldset>
      {settings.data.canManage
        ? <button type="submit" className="btn btn--primary btn--sm mt-3" disabled={save.isPending || invalidGuideline || !Object.keys(changes).length}>{copy.save}</button>
        : <p className="mt-3 text-xs text-paper/65">{copy.restricted}</p>}
      {save.isSuccess && <p role="status" className="mt-2 text-sm text-emerald-300">{copy.saved}</p>}
      {save.isError && <p role="alert" className="mt-2 text-sm text-amber-200">{copy.error}</p>}
    </form>}
  </section>;
}
