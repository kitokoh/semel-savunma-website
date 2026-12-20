import { BookOpen, Languages } from "lucide-react";
import { DICTIONARIES, LOCALES, LOCALE_META } from "@/i18n/dictionary";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { interfaceCoverage } from "./admin-terminology-coverage";

const copy = {
  fr: {
    purpose: "À quoi sert le lexique ?",
    description: "Le lexique harmonise les termes entre les langues à partir de traductions validées. Un terme inconnu reste dans sa langue d’origine. Il ne s’agit pas d’un contrôle qualité des produits.",
    languages: "Langues de l’interface",
    scope: "Ce contrôle en lecture seule porte sur les textes par défaut de l’interface. Il ne mesure pas les traductions des fiches ni les textes personnalisés enregistrés.",
    present: "textes présents", missing: "Clés manquantes", all: "Aucune clé manquante",
  },
  en: {
    purpose: "What is the glossary for?",
    description: "The glossary keeps wording consistent across languages using approved translations. Unknown terms stay in their original language. This is not a product quality inspection.",
    languages: "Interface languages",
    scope: "This read-only check covers the default interface text, not product translations or saved custom text.",
    present: "available strings", missing: "Missing keys", all: "No missing keys",
  },
  tr: {
    purpose: "Terim sözlüğü ne işe yarar?",
    description: "Terim sözlüğü, onaylı çevirilerle diller arasında tutarlılık sağlar. Bilinmeyen terimler özgün dilinde kalır. Bu, ürün kalite denetimi değildir.",
    languages: "Arayüz dilleri",
    scope: "Bu salt okunur kontrol varsayılan arayüz metinlerini kapsar; ürün çevirilerini veya kaydedilmiş özel metinleri ölçmez.",
    present: "mevcut metin", missing: "Eksik anahtarlar", all: "Eksik anahtar yok",
  },
  ar: {
    purpose: "ما وظيفة المسرد؟",
    description: "يوحّد المسرد المصطلحات بين اللغات باستخدام ترجمات معتمدة. تبقى المصطلحات غير المعروفة بلغتها الأصلية. هذا ليس فحصًا لجودة المنتجات.",
    languages: "لغات الواجهة",
    scope: "يتحقق هذا الفحص للقراءة فقط من نصوص الواجهة الافتراضية، لا من ترجمات المنتجات أو النصوص المخصّصة المحفوظة.",
    present: "نص متاح", missing: "المفاتيح المفقودة", all: "لا مفاتيح مفقودة",
  },
  ru: {
    purpose: "Для чего нужен глоссарий?",
    description: "Глоссарий согласует термины на разных языках на основе утверждённых переводов. Незнакомые термины остаются на исходном языке. Это не проверка качества продукции.",
    languages: "Языки интерфейса",
    scope: "Проверяются только стандартные тексты интерфейса, а не переводы карточек или сохранённые пользовательские тексты. Режим только для чтения.",
    present: "доступных строк", missing: "Отсутствующие ключи", all: "Все ключи на месте",
  },
  uk: {
    purpose: "Для чого потрібен глосарій?",
    description: "Глосарій узгоджує терміни різними мовами за затвердженими перекладами. Невідомі терміни залишаються мовою оригіналу. Це не перевірка якості продукції.",
    languages: "Мови інтерфейсу",
    scope: "Перевіряються лише стандартні тексти інтерфейсу, а не переклади карток чи збережені власні тексти. Режим лише для читання.",
    present: "наявних рядків", missing: "Відсутні ключі", all: "Усі ключі на місці",
  },
} as const;

export default function AdminTerminology() {
  const { locale } = useI18n();
  const labels = copy[locale];
  return <AdminShell>
    <div className="space-y-4">
      <section aria-labelledby="terminology-purpose" className="rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-5">
        <h2 id="terminology-purpose" className="flex items-center gap-2 text-lg font-semibold">
          <BookOpen size={18} aria-hidden="true" />{labels.purpose}
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-paper/75">{labels.description}</p>
      </section>
      <section aria-labelledby="terminology-languages" className="rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-5">
        <h2 id="terminology-languages" className="flex items-center gap-2 text-lg font-semibold">
          <Languages size={18} aria-hidden="true" />{labels.languages}
        </h2>
        <p className="mb-4 mt-2 max-w-3xl text-sm text-paper/75">{labels.scope}</p>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {LOCALES.map(language => {
            const meta = LOCALE_META[language];
            const status = interfaceCoverage(DICTIONARIES.tr, DICTIONARIES[language]);
            return <li key={language} className="min-w-0 rounded-lg border border-paper/15 bg-ink p-3">
              <p className="font-medium" lang={meta.htmlLang}><bdi>{meta.label}</bdi></p>
              <p className="mt-1 text-sm text-paper/75"><bdi>{status.present.toLocaleString(locale)} / {status.total.toLocaleString(locale)}</bdi> {labels.present}</p>
              {status.missing.length > 0 ? <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-amber-200">{labels.missing} ({status.missing.length})</summary>
                <ul className="mt-2 max-h-32 overflow-y-auto text-xs text-paper/80" dir="ltr">
                  {status.missing.map(key => <li key={key} className="break-all"><code>{key}</code></li>)}
                </ul>
              </details> : <p className="mt-2 text-xs text-paper/65">{labels.all}</p>}
            </li>;
          })}
        </ul>
      </section>
    </div>
  </AdminShell>;
}
