import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { cloudDraftCopy, cloudProviders, type CloudProvider } from "./cloud-mail-draft-copy";
import { CloudMailProviderControl } from "./CloudMailProviderControl";

const COPY = {
  fr: {
    title: "Brouillons d’e-mail · IA locale",
    ready: "Activé dans la configuration du serveur",
    missing: "Non configuré sur le serveur",
    unavailable: "État indisponible",
    info: "Seules les notes saisies pour un brouillon sont traitées sur le serveur. Aucun message de la boîte n’est lu par le modèle, et aucun brouillon n’est expédié automatiquement.",
    go: "Ouvrir la messagerie",
  },
  en: {
    title: "Email drafts · Local AI",
    ready: "Enabled in the server configuration",
    missing: "Not configured on the server",
    unavailable: "Status unavailable",
    info: "Only notes entered for a draft are processed on the server. The model does not read your mailbox and drafts are never sent automatically.",
    go: "Open mailbox",
  },
  tr: {
    title: "E-posta taslakları · Yerel yapay zekâ",
    ready: "Sunucu yapılandırmasında etkin",
    missing: "Sunucuda yapılandırılmadı",
    unavailable: "Duruma ulaşılamıyor",
    info: "Yalnızca taslak için girilen notlar sunucuda işlenir. Model posta kutusunu okumaz ve taslaklar otomatik olarak gönderilmez.",
    go: "Posta kutusunu aç",
  },
  ar: {
    title: "مسودات البريد · ذكاء اصطناعي محلي",
    ready: "مفعّل في إعدادات الخادم",
    missing: "غير مهيأ على الخادم",
    unavailable: "الحالة غير متوفرة",
    info: "تُعالج على الخادم الملاحظات المُدخلة للمسودة فقط. لا يقرأ النموذج صندوق البريد ولا تُرسل المسودات تلقائيًا.",
    go: "فتح صندوق البريد",
  },
  ru: {
    title: "Черновики писем · локальный ИИ",
    ready: "Включено в настройках сервера",
    missing: "Не настроено на сервере",
    unavailable: "Статус недоступен",
    info: "На сервере обрабатываются только заметки для черновика. Модель не читает почтовый ящик, а черновики не отправляются автоматически.",
    go: "Открыть почтовый ящик",
  },
  uk: {
    title: "Чернетки листів · локальний ШІ",
    ready: "Увімкнено в налаштуваннях сервера",
    missing: "Не налаштовано на сервері",
    unavailable: "Стан недоступний",
    info: "На сервері обробляються лише нотатки для чернетки. Модель не читає поштову скриньку, а чернетки не надсилаються автоматично.",
    go: "Відкрити поштову скриньку",
  },
} as const;

export default function LocalMailDraftSettings() {
  const { locale, t } = useI18n();
  const copy = COPY[locale] ?? COPY.en;
  const status = trpc.integrations.localMailDraftStatus.useQuery();
  const external = trpc.integrations.cloudMailProviderSettings.useQuery(undefined,{retry:false});
  const cloud = cloudDraftCopy[locale];

  return (
    <>
    <section className="mt-5 border border-paper/15 bg-steel p-5">
      <h3 className="font-display text-xl text-paper">{copy.title}</h3>
      <p role="status" className={status.data?.configured ? "mt-1 text-xs text-emerald-300" : "mt-1 text-xs text-amber-200"}>
        {status.isPending ? t("adm.loading") : status.isError ? copy.unavailable : status.data?.configured ? copy.ready : copy.missing}
      </p>
      <p className="mt-3 max-w-2xl text-sm text-paper/60">{copy.info}</p>
      <Link href="/admin/communication" className="btn btn--ghost btn--sm mt-4">{copy.go}</Link>
    </section>
    <section className="mt-5 border border-paper/15 bg-steel p-5">
      <h3 className="font-display text-xl text-paper">{cloud.title}</h3>
      <p className="mt-2 max-w-2xl text-sm text-paper/70">{cloud.rule}</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {(Object.keys(cloudProviders) as CloudProvider[]).map(key=>{
          const state = external.data?.providers[key];
          return <li key={key} className="rounded border border-paper/15 p-3">
            <strong>{cloudProviders[key].label}</strong>
            <p role="status" className={state?.enabled ? "text-xs text-emerald-300" : "text-xs text-amber-200"}>
              {external.isPending ? t("adm.loading") : external.isError ? cloud.statusError : state?.enabled ? cloud.on : cloud.off}
            </p>
            <a className="mt-1 inline-block text-xs text-brand-soft underline" href={cloudProviders[key].privacy}
              target="_blank" rel="noopener noreferrer">{cloud.terms}</a>
            {state && <CloudMailProviderControl provider={key} state={state} canManage={!!external.data?.canManage}/>}
          </li>;
        })}
      </ul>
      <p className="mt-3 max-w-2xl text-xs text-paper/70">{cloud.account}</p>
    </section>
    </>
  );
}
