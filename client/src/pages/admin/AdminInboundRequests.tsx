import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { CommunicationWorkspaceNav } from "./CommunicationWorkspaceNav";
import InboundCaseBoard from "./InboundCaseBoard";

const COPY = {
  fr: {
    title: "Tâches internes",
    intro: "Cette liste sert uniquement aux rappels de l’équipe sur l’accès au compte, l’aide au site ou une question administrative. Elle ne suit ni un e-mail reçu ni une demande client.",
  },
  en: {
    title: "Internal tasks",
    intro: "Use this list only for team reminders about account access, website help or an administrative question. It does not track received email or customer requests.",
  },
  tr: {
    title: "İç görevler",
    intro: "Bu liste yalnızca ekip içi hesap erişimi, site yardımı veya idari soru hatırlatmaları içindir. Gelen e-postaları ya da müşteri taleplerini takip etmez.",
  },
  ar: {
    title: "مهام داخلية",
    intro: "تُستخدم هذه القائمة لتذكيرات الفريق بشأن الدخول إلى الحساب أو المساعدة في الموقع أو سؤال إداري. لا تتابع البريد الوارد أو طلبات العملاء.",
  },
  ru: {
    title: "Внутренние задачи",
    intro: "Этот список предназначен только для напоминаний команде о доступе к аккаунту, помощи по сайту или административном вопросе. Он не отслеживает входящую почту и запросы клиентов.",
  },
  uk: {
    title: "Внутрішні завдання",
    intro: "Цей список призначений лише для нагадувань команді про доступ до облікового запису, допомогу із сайтом або адміністративне питання. Він не відстежує вхідні листи чи запити клієнтів.",
  },
} as const;

export default function AdminInboundRequests() {
  const { locale } = useI18n();
  const copy = COPY[locale];
  return <AdminShell>
    <CommunicationWorkspaceNav active="inbound" />
    <section aria-labelledby="inbound-requests-heading" className="mx-auto max-w-4xl space-y-5 lg:space-y-6">
      <div className="space-y-2">
        <h2 id="inbound-requests-heading" className="font-display text-2xl font-semibold text-paper sm:text-3xl">{copy.title}</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-paper/75 sm:text-base">{copy.intro}</p>
      </div>
    </section>
    <div className="mx-auto mt-6 max-w-4xl"><InboundCaseBoard /></div>
  </AdminShell>;
}
