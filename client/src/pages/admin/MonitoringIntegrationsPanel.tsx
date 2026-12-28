import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import PostHogHealthPanel from "./PostHogHealthPanel";
import SentryMonitoringPanel from "./SentryMonitoringPanel";
import OperationsHealthPanel from "./OperationsHealthPanel";

const copy = {
  fr: { tab: "Supervision", intro: "Erreurs techniques et tendances de fonctionnement. Aucun contenu client, aucune activité individuelle ni aucun suivi dans le navigateur." },
  en: { tab: "Monitoring", intro: "Technical errors and service trends. No customer content, individual activity or browser tracking." },
  tr: { tab: "İzleme", intro: "Teknik hatalar ve hizmet eğilimleri. Müşteri içeriği, bireysel etkinlik veya tarayıcı takibi yoktur." },
  ar: { tab: "المراقبة", intro: "الأخطاء التقنية واتجاهات الخدمة. لا محتوى للعملاء أو نشاط فردي أو تتبّع في المتصفح." },
  ru: { tab: "Мониторинг", intro: "Технические ошибки и динамика работы сервиса. Без содержимого клиентов, индивидуальной активности и отслеживания в браузере." },
  uk: { tab: "Моніторинг", intro: "Технічні помилки та тенденції роботи сервісу. Без вмісту клієнтів, індивідуальної активності й відстеження в браузері." },
} as const;
export function monitoringTabLabel(locale: keyof typeof copy) { return copy[locale].tab; }

export default function MonitoringIntegrationsPanel() {
  const { locale } = useI18n();
  const utils = trpc.useUtils();
  const operations = trpc.operationsHealth.status.useQuery(undefined, {
    retry: false, refetchInterval: 60_000, refetchIntervalInBackground: false,
  });
  const sentry = trpc.sentryMonitoring.status.useQuery(undefined, { retry: false });
  const posthog = trpc.posthogMonitoring.status.useQuery(undefined, {
    retry: false, refetchInterval: 60_000, refetchIntervalInBackground: false,
  });
  // Credential-bearing input goes directly through the typed client, with
  // no React Query mutation state or browser cache. Only refresh status.
  const refreshAfter = async <T,>(action: Promise<T>, refresh: () => Promise<unknown>) => {
    const result = await action;
    void refresh();
    return result;
  };
  return <div className="space-y-5">
    <p className="max-w-3xl text-sm leading-relaxed text-paper/70">{copy[locale].intro}</p>
    <OperationsHealthPanel status={operations.data} failed={operations.isError}
      refreshing={operations.isFetching} refresh={() => operations.refetch()} />
    <SentryMonitoringPanel status={sentry.data} failed={sentry.isError}
      saveDsn={dsn => refreshAfter(utils.client.sentryMonitoring.configure.mutate({ dsn }), sentry.refetch)}
      clear={() => refreshAfter(utils.client.sentryMonitoring.clear.mutate({ confirmed: true }), sentry.refetch)}
      setEnabled={(enabled, confirmed) => refreshAfter(utils.client.sentryMonitoring.setEnabled.mutate({ enabled, confirmed }), sentry.refetch)}
      preview={() => utils.sentryMonitoring.preview.fetch()}
      sendSynthetic={() => refreshAfter(utils.client.sentryMonitoring.test.mutate({ confirmed: true }), sentry.refetch)}
    />
    <PostHogHealthPanel status={posthog.data} isError={posthog.isError} refresh={() => posthog.refetch()}
      configure={input => refreshAfter(utils.client.posthogMonitoring.configure.mutate(input), posthog.refetch)}
      setEnabled={input => refreshAfter(utils.client.posthogMonitoring.setEnabled.mutate(input), posthog.refetch)}
    />
  </div>;
}
