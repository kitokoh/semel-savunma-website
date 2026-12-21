import { ArrowDownToLine, Package, ShoppingBag, Smartphone } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";

const install = {
  fr: ["Installation Android", "Téléchargez l’APK sur votre téléphone.", "Ouvrez le fichier dans Téléchargements.", "Vérifiez le nom de l’application puis confirmez l’installation."],
  en: ["Android installation", "Download the APK on your phone.", "Open the file in Downloads.", "Check the app name and confirm installation."],
  tr: ["Android kurulumu", "APK dosyasını telefonunuza indirin.", "Dosyayı İndirilenler klasöründen açın.", "Uygulama adını kontrol edip kurulumu onaylayın."],
  ar: ["التثبيت على أندرويد", "نزّل ملف APK على هاتفك.", "افتح الملف من التنزيلات.", "تحقق من اسم التطبيق ثم أكد التثبيت."],
  ru: ["Установка на Android", "Скачайте APK на телефон.", "Откройте файл в разделе «Загрузки».", "Проверьте название приложения и подтвердите установку."],
  uk: ["Встановлення на Android", "Завантажте APK на телефон.", "Відкрийте файл у розділі «Завантаження».", "Перевірте назву застосунку та підтвердьте встановлення."],
};

export function Installation({ compact = false }: { compact?: boolean }) {
  const { locale } = useI18n();
  const [label, ...steps] = install[locale];
  return (
    <details open={!compact} className="mt-4 rounded-2xl border border-white/15 bg-white/[0.04] px-5 text-white">
      <summary className="cursor-pointer py-4 text-sm font-semibold focus-visible:outline-offset-4">
        <Smartphone aria-hidden="true" className="mx-2 inline size-4 text-teal-300" />{label}
      </summary>
      <ol className="grid gap-4 pb-5 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step} className="flex items-start gap-3 text-sm leading-6 text-white/85">
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-teal-300/10 font-mono text-xs text-teal-200">0{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function AdminDownloads() {
  const { t } = useI18n();
  const apps = [
    { name: "Semel Stock", Icon: Package, color: "#ffc178", body: t("adm.mobileAppHint"),
      href: "/api/admin/mobile/latest.apk", file: "semel-stock.apk", action: t("adm.mobileAppDownload") },
    { name: "Semel Client", Icon: ShoppingBag, color: "#79e2d0", body: t("acc.mobileBody"),
      href: "/api/admin/mobile/client/latest.apk", file: "semel-client.apk", action: t("acc.mobileDownload") },
  ];
  return (
    <section className="my-6" aria-labelledby="android-downloads">
      <h2 id="android-downloads" className="mb-4 text-xl font-semibold text-white">{t("acc.mobileApp")} · Android</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {apps.map(({ name, Icon, color, body, href, file, action }) => (
          <article key={file} className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#101c30] p-5 sm:p-6"
            style={{ backgroundImage: "radial-gradient(circle at 85% 0%," + color + "26,transparent 65%)" }}>
            <Icon aria-hidden="true" className="absolute -end-4 -top-5 -z-10 size-36 -rotate-12 opacity-10" strokeWidth={1} style={{ color }} />
            <div className="flex items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-[#101c30]" style={{ backgroundColor: color }}>
                <Icon aria-hidden="true" size={26} />
              </span>
              <div><span dir="ltr" className="font-mono text-xs tracking-wider" style={{ color }}>ANDROID · APK</span>
                <h3 className="text-xl font-semibold text-white"><bdi>{name}</bdi></h3>
              </div>
            </div>
            <p className="my-5 grow text-sm leading-6 text-white/80">{body}</p>
            <a href={href} download={file} style={{ backgroundColor: color }}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-3 text-center text-sm font-semibold text-[#101c30] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <ArrowDownToLine aria-hidden="true" className="size-5 shrink-0" />
              <span>{action}<span className="sr-only"> — {name}</span></span>
            </a>
          </article>
        ))}
      </div>
      <Installation compact />
    </section>
  );
}
